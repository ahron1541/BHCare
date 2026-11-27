require('reflect-metadata');
const {test,before,after,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {Module,Global}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {ConfigModule}=require('@nestjs/config');
const {JwtService}=require('@nestjs/jwt');
const {DataSource}=require('typeorm');
const {AuthModule}=require('../dist/auth/auth.module');
const {ServicesModule}=require('../dist/services/services.module');
const {Service}=require('../dist/services/entities/service.entity');
const {User}=require('../dist/users/entities/user.entity');
const {validationPipe}=require('../dist/config/validation');
// Real HTTP/validation/guards with repository doubles; no .env, MySQL or privileged live accounts.
let records=[],nextId=1,fail=false,linked=new Set();
const users=[{userId:1,role:'Patient'},{userId:2,role:'Staff'},{userId:3,role:'Admin'}];
const guard=()=>{if(fail)throw new Error('private SQL detail');};
const services={
 create:d=>Object.assign(new Service(),d),
 async save(s){guard();const r={serviceId:nextId++,serviceName:s.serviceName};records.push(r);return {...r};},
 async find(){guard();return records.map(r=>({...r}));},
 async findOneBy({serviceId}){guard();return records.find(r=>r.serviceId===serviceId)??null;},
 async update({serviceId},data){guard();const r=records.find(r=>r.serviceId===serviceId);if(r)Object.assign(r,data);return {affected:r?1:0};},
 async delete({serviceId}){guard();if(linked.has(serviceId))throw {driverError:{code:'ER_ROW_IS_REFERENCED_2'}};const n=records.length;records=records.filter(r=>r.serviceId!==serviceId);return {affected:n-records.length};},
};
class FakeDB{};Global()(FakeDB);Module({providers:[{provide:DataSource,useValue:{options:{type:'mysql'},entityMetadatas:[{target:User},{target:Service}],getRepository:t=>t.name==='RevokedToken'?{findOneBy:async()=>null}:t===Service?services:{findOne:async o=>users.find(u=>u.userId===o.where.userId)}}}],exports:[DataSource]})(FakeDB);
process.env.JWT_SECRET=randomBytes(48).toString('hex');
class TestApp{};Module({imports:[ConfigModule.forRoot({isGlobal:true,ignoreEnvFile:true}),FakeDB,AuthModule,ServicesModule]})(TestApp);
let app,url,tokens;
async function request(method,path='',body,role='Staff'){
 const headers={};if(role)headers.Authorization='Bearer '+(tokens[role]??role);if(body!==undefined)headers['content-type']='application/json';
 const r=await fetch(url+'/api/v1/services'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const text=await r.text();return {status:r.status,data:text?JSON.parse(text):null,text};
}
async function create(role='Staff',name='Health consultation'){const r=await request('POST','',{serviceName:name},role);assert.equal(r.status,201);return r.data;}
before(async()=>{app=await NestFactory.create(TestApp,{logger:false});app.useGlobalPipes(validationPipe());await app.listen(0,'127.0.0.1');url=await app.getUrl();const jwt=app.get(JwtService);tokens={};for(const u of users)tokens[u.role]=await jwt.signAsync({sub:u.userId,role:u.role});});
beforeEach(()=>{records=[];nextId=1;linked.clear();fail=false});after(async()=>{if(app)await app.close()});
test('Staff creates a service with generated ID and trimmed name',async()=>{const s=await create('Staff',' Consultation ');assert.deepEqual(s,{serviceId:1,serviceName:'Consultation'});});
test('all three roles can list and retrieve services',async()=>{const s=await create();for(const role of ['Patient','Staff','Admin']){assert.deepEqual((await request('GET','',undefined,role)).data,[s]);const r=await request('GET','/'+s.serviceId,undefined,role);assert.equal(r.status,200);assert.deepEqual(r.data,s);}});
test('empty service list returns 200 with an empty array',async()=>{const r=await request('GET');assert.equal(r.status,200);assert.deepEqual(r.data,[]);});
test('Staff and Admin each have full CRUD permission',async()=>{for(const role of ['Staff','Admin']){const s=await create(role);const r=await request('PATCH','/'+s.serviceId,{serviceName:'Updated'},role);assert.equal(r.status,200);assert.equal(r.data.serviceName,'Updated');assert.equal((await request('DELETE','/'+s.serviceId,undefined,role)).status,204);}});
test('delete returns 204 without a body and subsequent read returns 404',async()=>{const s=await create();const r=await request('DELETE','/'+s.serviceId);assert.equal(r.status,204);assert.equal(r.text,'');assert.equal((await request('GET','/'+s.serviceId)).status,404);});
test('missing services return 404 for get, patch and delete',async()=>{for(const [method,body] of [['GET',undefined],['PATCH',{serviceName:'Valid'}],['DELETE',undefined]])assert.equal((await request(method,'/999',body)).status,404);});
test('missing, blank, nonstring, long and unexpected fields return 400',async()=>{await create();for(const body of [{},{serviceName:''},{serviceName:'   '},{serviceName:null},{serviceName:3},{serviceName:'x'.repeat(101)},{serviceName:'Valid',serviceId:4},{serviceName:'Valid',schedules:[]}])for(const method of ['POST','PATCH'])assert.equal((await request(method,method==='POST'?'':'/1',body)).status,400);assert.equal(records.length,1);});
test('100-character name is accepted',async()=>{const s=await create('Admin','x'.repeat(100));assert.equal(s.serviceName.length,100);});
test('invalid, zero, negative and oversized IDs return 400',async()=>{for(const id of ['abc','0','-1','1.5','2147483648','1e2'])for(const method of ['GET','PATCH','DELETE'])assert.equal((await request(method,'/'+id,method==='PATCH'?{serviceName:'Valid'}:undefined)).status,400);});
test('all five endpoints require valid authentication',async()=>{for(const role of [null,'invalid-token'])for(const [method,path,body] of [['GET',''],['GET','/1'],['POST','',{serviceName:'Valid'}],['PATCH','/1',{serviceName:'Valid'}],['DELETE','/1']])assert.equal((await request(method,path,body,role)).status,401);});
test('Patient cannot create, update or delete',async()=>{await create();for(const [method,path,body] of [['POST','',{serviceName:'Valid'}],['PATCH','/1',{serviceName:'Changed'}],['DELETE','/1']])assert.equal((await request(method,path,body,'Patient')).status,403);assert.equal(records.length,1);assert.equal(records[0].serviceName,'Health consultation');});
test('referenced service returns 409 and remains present',async()=>{await create();linked.add(1);assert.equal((await request('DELETE','/1')).status,409);assert.equal(records.length,1);});
test('unexpected repository errors are safe 503 responses',async()=>{fail=true;for(const [method,path,body] of [['GET',''],['GET','/1'],['POST','',{serviceName:'Valid'}],['PATCH','/1',{serviceName:'Valid'}],['DELETE','/1']]){const r=await request(method,path,body);assert.equal(r.status,503);assert.ok(!r.text.includes('SQL'));}});
