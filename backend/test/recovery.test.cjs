require('reflect-metadata');
const {test,before,after,beforeEach}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const {randomBytes}=require('node:crypto');
const {Module,Global}=require('@nestjs/common'),{NestFactory}=require('@nestjs/core'),{ConfigModule}=require('@nestjs/config'),{DataSource}=require('typeorm');
const {AuthModule}=require('../dist/auth/auth.module'),{PasswordService}=require('../dist/auth/password.service'),{SecurityQuestion}=require('../dist/auth/entities/security-question.entity'),{PasswordRecoveryService}=require('../dist/auth/password-recovery.service'),{RecoveryThrottle}=require('../dist/auth/recovery-throttle'),{User}=require('../dist/users/entities/user.entity'),{validationPipe}=require('../dist/config/validation');
const id=2147483501,answer='fictional blue canoe',email='question@example.com',oldPassword='fictional-old-password',newPassword='fictional-new-password';let user,fixture,fail=false;
let queue=Promise.resolve();
const manager={async findOne(t,o){if(fail)throw Error('private SQL');return t===User?(user?.email===o.where.email?user:null):fixture},async save(t,v){if(fail)throw Error('private SQL');fixture=v;return v},async update(e,c,v){if(fail)throw Error('private SQL');Object.assign(user,v)}};
const repo={createQueryBuilder(){return {addSelect(){return this},where(){return this},async getOne(){return user}}},async findOne(){return user}};
class FakeDB{};Global()(FakeDB);Module({providers:[{provide:DataSource,useValue:{options:{type:'mysql'},entityMetadatas:[{target:User}],getRepository:t=>t===User?repo:{findOneBy:async()=>null},transaction:async(i,fn)=>{assert.equal(i,'READ COMMITTED');const previous=queue;let release;queue=new Promise(r=>release=r);await previous;const oldUser=structuredClone(user),oldFixture=structuredClone(fixture);try{return await fn(manager)}catch(e){user=oldUser;fixture=oldFixture;throw e}finally{release()}}}}],exports:[DataSource]})(FakeDB);
process.env.JWT_SECRET=randomBytes(48).toString('hex');process.env.NODE_ENV='test';class App{};Module({imports:[ConfigModule.forRoot({isGlobal:true,ignoreEnvFile:true}),FakeDB,AuthModule]})(App);
let app,url,store,passwords;async function post(route,body){const r=await fetch(url+'/api/v1/auth/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const data=await r.json();assert.ok(!/answerHash|passwordHash|private SQL|demoCode/.test(JSON.stringify(data)));return {status:r.status,data}}
const forgot=(value=email)=>post('forgot-password',{email:value});const reset=(a=answer,extra={})=>post('reset-password',{email,securityAnswer:a,newPassword,...extra});
before(async()=>{app=await NestFactory.create(App,{logger:false});app.useGlobalPipes(validationPipe());await app.listen(0,'127.0.0.1');url=await app.getUrl();store=app.get(PasswordRecoveryService);passwords=app.get(PasswordService)});
beforeEach(async()=>{process.env.NODE_ENV='test';fail=false;app.get(RecoveryThrottle).buckets.clear();user={userId:id,email,fullName:'Fictional Question Patient',role:'Patient',passwordHash:await passwords.hash(oldPassword)};fixture={userId:id,email,question:'What is the fictional phrase?',answerHash:await passwords.hash(answer),attempts:0,attemptWindowEndsAt:null}});after(async()=>{await app.close();});
test('forgot returns configured question, no answer/hash/code',async()=>{const r=await forgot();assert.equal(r.status,200);assert.equal(r.data.securityQuestion,fixture.question);assert.ok(!JSON.stringify(r.data).includes(answer))});
test('correct answer updates password hash and enables actual login handler',async()=>{assert.equal((await forgot()).status,200);assert.equal((await reset()).status,200);assert.notEqual(user.passwordHash,newPassword);assert.ok(await passwords.verify(newPassword,user.passwordHash));assert.equal((await post('login',{email,password:newPassword})).status,200);assert.equal((await post('login',{email,password:oldPassword})).status,401)});
test('answer normalization trims and ignores case',async()=>assert.equal((await reset('  FICTIONAL BLUE CANOE  ')).status,200));
test('incorrect answers do not update password',async()=>{const old=user.passwordHash;assert.equal((await reset('wrong')).status,400);assert.equal(user.passwordHash,old);assert.equal(fixture.attempts,1)});
test('five wrong answers lock even correct answers; forgot cannot clear lock',async()=>{for(let i=0;i<5;i++)assert.equal((await reset('wrong')).status,400);await forgot();assert.equal((await reset()).status,400)});
test('attempt state survives a new recovery service',async()=>{await reset('wrong');const {ConfigService}=require('@nestjs/config');const fresh=new PasswordRecoveryService(app.get(DataSource),passwords,app.get(ConfigService),app.get(RecoveryThrottle));assert.equal(fixture.attempts,1);await assert.rejects(()=>fresh.reset({email,securityAnswer:'wrong',newPassword},'127.0.0.1'));assert.equal(fixture.attempts,2)});
test('expired attempt window permits recovery',async()=>{fixture.attempts=5;fixture.attemptWindowEndsAt=new Date(Date.now()-1);assert.equal((await reset()).status,200)});
test('successful reset has ten-minute cooldown',async()=>{assert.equal((await reset()).status,200);assert.equal((await reset()).status,400)});
test('concurrent resets cannot both succeed',async()=>{const r=await Promise.all([reset(),reset()]);assert.equal(r.filter(x=>x.status===200).length,1);assert.ok(r.every(x=>[200,400,503].includes(x.status)))});
test('unknown email returns generic and reset rejects',async()=>{assert.equal((await forgot('unknown@example.com')).data.securityQuestion,undefined);assert.equal((await reset(answer,{email:'unknown@example.com'})).status,400)});
test('privileged accounts cannot recover',async()=>{for(const patch of [{role:'Staff'},{role:'Admin'}]){const original={...user};Object.assign(user,patch);assert.equal((await forgot()).data.securityQuestion,undefined);assert.equal((await reset()).status,400);user=original}});
test('production and absent environment disabled',async()=>{for(const value of ['production',undefined]){if(value)process.env.NODE_ENV=value;else delete process.env.NODE_ENV;assert.equal((await forgot()).status,503);assert.equal((await reset()).status,503)}});
test('socket gate refuses remote and missing addresses',()=>{for(const address of ['203.0.113.1',undefined])assert.throws(()=>store.assertLocal(address));store.assertLocal('127.0.0.1')});
test('invalid bodies and old code fields rejected',async()=>{for(const body of [{phoneNumber:'00000000001'},{email:'bad'},{email,code:'123456'}])assert.equal((await post('forgot-password',body)).status,400);for(const patch of [{newPassword:'short'},{securityAnswer:''},{securityAnswer:'   '},{code:'123456'}])assert.equal((await reset(answer,patch)).status,400)});
test('rate limit applies to both endpoints',async()=>{for(let i=0;i<10;i++)await forgot('unknown@example.com');assert.equal((await forgot()).status,429);assert.equal((await reset()).status,429)});
test('database failures and users without questions fail safely',async()=>{fail=true;assert.equal((await forgot()).status,503);assert.equal((await reset()).status,503);fail=false;fixture=null;const hash=user.passwordHash;assert.equal((await reset()).status,400);assert.equal(user.passwordHash,hash)});

for(const domain of ['gmail.com','yahoo.com','outlook.com']) {
  test('registered Patient recovery accepts '+domain+' in local testing',async()=>{
    const registeredEmail='fictional-classroom@'+domain;user.email=registeredEmail;
    const question=await forgot(registeredEmail);assert.equal(question.status,200);assert.equal(question.data.securityQuestion,fixture.question);
    assert.equal((await reset(answer,{email:registeredEmail})).status,200);
    assert.ok(await passwords.verify(newPassword,user.passwordHash));
    assert.equal((await post('login',{email:registeredEmail,password:newPassword})).status,200);
    assert.equal((await reset(answer,{email:registeredEmail})).status,400);
  });
}
