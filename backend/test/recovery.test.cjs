require('reflect-metadata');
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { Module, Global } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { ConfigModule } = require('@nestjs/config');
const { DataSource } = require('typeorm');
const { AuthModule } = require('../dist/auth/auth.module');
const { PasswordService } = require('../dist/auth/password.service');
const { MockSmsService } = require('../dist/auth/mock-sms.service');
const { RecoveryThrottle } = require('../dist/auth/recovery-throttle');
const { User } = require('../dist/users/entities/user.entity');
const { PasswordReset } = require('../dist/auth/entities/password-reset.entity');
const { entities } = require('../dist/config/entities');
const { validationPipe } = require('../dist/config/validation');
const { AddPasswordReset1795651200001 } = require('../dist/migrations/1795651200001-AddPasswordReset');

// No real database, .env file, delivery network, or production routes are used.
let users=[], resets=[], tail=Promise.resolve(), transactionCalls=0, saves=0, failSaveUsed=false;
const fixture={userId:101,fullName:'Fictional Recovery Patient',email:'fixture@example.com',phoneNumber:'00000000101',role:'Patient'};
const oldPassword='test-only-old-password';
const newPassword='test-only-new-password';
const manager={
  async find(entity, options) {
    assert.equal(entity,User); assert.equal(options.take,2);
    return users.filter(u=>u.phoneNumber===options.where.phoneNumber).slice(0,2).map(u=>({userId:u.userId}));
  },
  async findOne(entity, options) {
    assert.equal(options.lock.mode,'pessimistic_write');
    const item=(entity===User?users:resets).find(u=>u.userId===options.where.userId);
    if(!item)return null;
    const copy=structuredClone(item);
    if(entity===PasswordReset && !options.select?.codeHash) delete copy.codeHash;
    return copy;
  },
  create(entity, data) {assert.equal(entity,PasswordReset);return {...data};},
  async save(entity, value) {
    assert.equal(entity,PasswordReset);
    if(value.usedAt && failSaveUsed)throw Error('simulated transaction failure');
    const index=resets.findIndex(r=>r.userId===value.userId);
    const row={...structuredClone(value),resetId:value.resetId||1};
    if(index<0)resets.push(row);else resets[index]=row;
    saves++;return row;
  },
  async update(entity, criteria, change) {
    assert.equal(entity,User);assert.deepEqual(Object.keys(change),['passwordHash']);
    const user=users.find(u=>u.userId===criteria.userId);assert.ok(user);Object.assign(user,change);
  },
};
const repository={
  createQueryBuilder() {
    let email;
    return {addSelect(){return this;},where(_sql,params){email=params.email;return this;},async getOne(){return users.find(u=>u.email===email)||null;}};
  },
};
const fakeDataSource={
  options:{type:'mysql'},entityMetadatas:[{target:User}],getRepository:()=>repository,
  transaction(isolation, work) {
    assert.equal(isolation,'READ COMMITTED');transactionCalls++;
    // Serialize as the application's user-row lock does, and simulate transaction rollback.
    const pending=tail.then(async()=>{
      const snapshot=structuredClone({users,resets});
      try{return await work(manager);}catch(error){users=snapshot.users;resets=snapshot.resets;throw error;}
    });
    tail=pending.catch(()=>{});return pending;
  },
};
class FakeDatabaseModule {}
Global()(FakeDatabaseModule);
Module({providers:[{provide:DataSource,useValue:fakeDataSource}],exports:[DataSource]})(FakeDatabaseModule);
process.env.JWT_SECRET=randomBytes(48).toString('hex');
process.env.NODE_ENV='test';
process.env.PASSWORD_RECOVERY_MODE='mock';
process.env.PASSWORD_RECOVERY_TEST_USER_IDS='101';
class TestApp {}
Module({imports:[ConfigModule.forRoot({isGlobal:true,ignoreEnvFile:true}),FakeDatabaseModule,AuthModule]})(TestApp);
let app,url,passwords,sms,throttle;
async function post(path,body) {
  const response=await fetch(url+'/api/v1/auth/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  return {status:response.status,data:await response.json()};
}
const forgot=(phoneNumber=fixture.phoneNumber)=>post('forgot-password',{phoneNumber});
const reset=(code,phoneNumber=fixture.phoneNumber)=>post('reset-password',{phoneNumber,code,newPassword});
async function issue() {
  assert.equal((await forgot()).status,200);
  const code=sms.takeCodeForTesting(101);assert.ok(typeof code==='string' && /^[0-9]{6}$/.test(code));return code;
}
const wrongFor=code=>code==='000000'?'000001':'000000';
before(async()=>{
  app=await NestFactory.create(TestApp,{logger:false});app.useGlobalPipes(validationPipe());
  await app.listen(0,'127.0.0.1');url=await app.getUrl();passwords=app.get(PasswordService);sms=app.get(MockSmsService);throttle=app.get(RecoveryThrottle);
});
beforeEach(async()=>{
  process.env.NODE_ENV='test';process.env.PASSWORD_RECOVERY_MODE='mock';process.env.PASSWORD_RECOVERY_TEST_USER_IDS='101';
  users=[{...fixture,passwordHash:await passwords.hash(oldPassword)}];resets=[];transactionCalls=0;saves=0;failSaveUsed=false;
  throttle.buckets.clear();sms.outbox.clear();
});
after(async()=>{if(app)await app.close();});

test('recovery disabled by default and real-SMS mode cannot be enabled',async()=>{
  for(const mode of [undefined,'disabled','real-sms']) {
    if(mode===undefined)delete process.env.PASSWORD_RECOVERY_MODE;else process.env.PASSWORD_RECOVERY_MODE=mode;
    assert.equal((await forgot()).status,503);assert.equal((await reset('000000')).status,503);
  }
  assert.equal(transactionCalls,0);
});
test('mock requires development/test environment and a nonempty explicit allowlist',async()=>{
  process.env.NODE_ENV='production';assert.equal((await forgot()).status,503);assert.equal((await reset('000000')).status,503);
  process.env.NODE_ENV='test';process.env.PASSWORD_RECOVERY_TEST_USER_IDS='';assert.equal((await forgot()).status,503);
  assert.equal(transactionCalls,0);
});
test('request prepares a six-digit code, a salted hash, and a ten-minute expiry without response disclosure',async()=>{
  const start=Date.now();const response=await forgot();assert.equal(response.status,200);
  assert.deepEqual(Object.keys(response.data).sort(),['delivery','message']);assert.equal(response.data.delivery,'development-mock');
  const code=sms.takeCodeForTesting(101);assert.ok(typeof code==='string' && /^[0-9]{6}$/.test(code));
  assert.equal(resets.length,1);assert.equal(resets[0].attempts,0);assert.equal(resets[0].usedAt,null);
  assert.ok(resets[0].codeHash!==code && resets[0].codeHash.startsWith('scrypt$'));
  assert.equal(await passwords.verify(code,resets[0].codeHash),true);
  assert.ok(resets[0].expiresAt.getTime()>=start+600000 && resets[0].expiresAt.getTime()<=Date.now()+600000);
});
test('unknown phone has the same generic response and creates no reset',async()=>{
  const unknown=await forgot('00000000999');assert.equal(resets.length,0);
  const known=await forgot();assert.deepEqual(unknown,known);
});
test('shared phone numbers receive a generic response without selecting an account',async()=>{
  users.push({...fixture,userId:102,email:'second@example.com'});assert.equal((await forgot()).status,200);
  assert.equal(resets.length,0);assert.equal((await reset('000000')).status,400);
});
test('nonallowlisted, nonfixture, and privileged users cannot use mock recovery',async()=>{
  process.env.PASSWORD_RECOVERY_TEST_USER_IDS='999';assert.equal((await forgot()).status,200);assert.equal(resets.length,0);
  process.env.PASSWORD_RECOVERY_TEST_USER_IDS='101';users[0].email='person@real-domain.test';await forgot();assert.equal(resets.length,0);
  users[0].email=fixture.email;users[0].role='Admin';await forgot();assert.equal(resets.length,0);
});
test('repeat code requests do not replace an active code or erase failed attempts',async()=>{
  const code=await issue();await reset(wrongFor(code));const original=resets[0].codeHash;
  assert.equal((await forgot()).status,200);assert.ok(resets[0].codeHash===original);assert.equal(resets[0].attempts,1);
  assert.equal(sms.takeCodeForTesting(101),undefined);
});
test('expired challenge may be replaced while keeping one reset row per user',async()=>{
  await issue();const hash=resets[0].codeHash;resets[0].expiresAt=new Date(Date.now()-1);resets[0].attempts=5;
  await issue();assert.equal(resets.length,1);assert.ok(resets[0].codeHash!==hash);assert.equal(resets[0].attempts,0);
});
test('correct code hashes the new password, marks used, and enables login with the new password only',async()=>{
  const code=await issue();const response=await reset(code);assert.equal(response.status,200);
  assert.deepEqual(Object.keys(response.data),['message']);assert.ok(resets[0].usedAt instanceof Date);
  assert.ok(users[0].passwordHash!==newPassword);assert.equal(await passwords.verify(newPassword,users[0].passwordHash),true);
  assert.equal((await post('login',{email:fixture.email,password:oldPassword})).status,401);
  assert.equal((await post('login',{email:fixture.email,password:newPassword})).status,200);
});
test('wrong code increments attempts and unknown phone receives the same invalid-code response',async()=>{
  const code=await issue();const wrong=await reset(wrongFor(code));assert.equal(wrong.status,400);assert.equal(resets[0].attempts,1);
  const unknown=await reset(wrongFor(code),'00000000999');assert.deepEqual(unknown,wrong);
  assert.equal(await passwords.verify(oldPassword,users[0].passwordHash),true);
});
test('five failures block even the correct code and resends cannot reset the counter',async()=>{
  const code=await issue();for(let i=0;i<5;i++)assert.equal((await reset(wrongFor(code))).status,400);
  assert.equal(resets[0].attempts,5);assert.equal((await reset(code)).status,400);
  await forgot();assert.equal(resets[0].attempts,5);assert.equal(sms.takeCodeForTesting(101),undefined);
});
test('expired codes are rejected without changing the password',async()=>{
  const code=await issue();resets[0].expiresAt=new Date(Date.now());assert.equal((await reset(code)).status,400);
  assert.equal(await passwords.verify(oldPassword,users[0].passwordHash),true);assert.equal(resets[0].usedAt,null);
});
test('used codes cannot be reused and a used challenge cannot be immediately reissued',async()=>{
  const code=await issue();assert.equal((await reset(code)).status,200);const hash=users[0].passwordHash;
  assert.equal((await reset(code)).status,400);assert.ok(users[0].passwordHash===hash);
  await forgot();assert.equal(sms.takeCodeForTesting(101),undefined);
});
test('simultaneous correct resets succeed only once with serialized transactions',async()=>{
  const code=await issue();const results=await Promise.all([reset(code),reset(code)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);assert.ok(resets[0].usedAt);
});
test('simultaneous requests issue only one active challenge',async()=>{
  const responses=await Promise.all([forgot(),forgot()]);assert.ok(responses.every(r=>r.status===200));
  assert.equal(resets.length,1);assert.equal(saves,1);
});
test('invalid phones, code formats, passwords, and extra fields return 400 without DB work',async()=>{
  for(const body of [{},{phoneNumber:'abc'},{phoneNumber:'1'.repeat(16)},{phoneNumber:fixture.phoneNumber,code:'123456'}]) {
    assert.equal((await post('forgot-password',body)).status,400);
  }
  for(const patch of [{code:'12345'},{code:123456},{newPassword:'short'},{newPassword:' '.repeat(10)},
    {newPassword:'x'.repeat(129)},{newPassword:123},{role:'Admin'},{phoneNumber:'abc'}]) {
    assert.equal((await post('reset-password',{phoneNumber:fixture.phoneNumber,code:'123456',newPassword,...patch})).status,400);
  }
  assert.equal(transactionCalls,0);
});
test('client request cap is shared by both recovery endpoints and does not depend on account existence',async()=>{
  for(let i=0;i<10;i++)assert.equal((await forgot('00000000999')).status,200);
  assert.equal((await forgot()).status,429);assert.equal((await reset('000000')).status,429);assert.equal(resets.length,0);
  for(const bucket of throttle.buckets.values())bucket.until=Date.now()-1;
  assert.equal((await forgot('00000000999')).status,200);
});
test('transaction failure restores both the old password and unused code; no internal details returned',async()=>{
  const code=await issue();const oldHash=users[0].passwordHash;failSaveUsed=true;
  const response=await reset(code);assert.equal(response.status,503);assert.equal(response.data.message,'Password recovery is temporarily unavailable.');
  assert.ok(users[0].passwordHash===oldHash);assert.equal(resets[0].usedAt,null);
});
test('mock outbox is in-process/test-only and expired messages cannot be read',async()=>{
  await forgot();process.env.NODE_ENV='development';assert.throws(()=>sms.takeCodeForTesting(101));
  process.env.NODE_ENV='test';for(const message of sms.outbox.values())message.expiresAt=Date.now()-1;
  assert.equal(sms.takeCodeForTesting(101),undefined);
});
test('offline metadata and migration checks cover only the six-field recovery table',async()=>{
  const source=new DataSource({type:'mysql',database:'offline_test',entities,synchronize:false,dropSchema:false,migrationsRun:false});
  await source.buildMetadatas(); // Build metadata only: never initialize a connection.
  const metadata=source.getMetadata(PasswordReset);
  assert.deepEqual(metadata.columns.map(c=>c.databaseName),['ResetID','UserID','CodeHash','ExpiresAt','UsedAt','Attempts']);
  assert.equal(metadata.primaryColumns[0].isGenerated,true);assert.equal(metadata.findColumnWithPropertyName('codeHash').isSelect,false);
  assert.equal(metadata.findColumnWithPropertyName('usedAt').isNullable,true);
  assert.equal(metadata.indices[0].isUnique,true);assert.equal(metadata.foreignKeys[0].referencedEntityMetadata.tableName,'users');
  assert.equal(metadata.foreignKeys[0].onDelete,'RESTRICT');
  const migration=new AddPasswordReset1795651200001();const queries=[];
  await migration.up({hasTable:async name=>name==='users',query:async sql=>queries.push(sql)});
  assert.equal(queries.length,1);assert.match(queries[0],/^CREATE TABLE `password_resets`/);
  assert.ok(!/\b(DROP|DELETE|UPDATE|INSERT|ALTER)\b/.test(queries[0].replace('ON DELETE RESTRICT ON UPDATE RESTRICT','')));
  let writes=0;
  await assert.rejects(migration.up({hasTable:async()=>true,query:async()=>{writes++;}}),/already exists/);
  await assert.rejects(migration.up({hasTable:async()=>false,query:async()=>{writes++;}}),/missing/);
  assert.equal(writes,0);
});
