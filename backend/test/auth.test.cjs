require('reflect-metadata');
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { Module, Global, Controller, Get, Req } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { ConfigModule, ConfigService } = require('@nestjs/config');
const { JwtService } = require('@nestjs/jwt');
const { DataSource } = require('typeorm');
const { AuthModule } = require('../dist/auth/auth.module');
const { AuthService } = require('../dist/auth/auth.service');
const { PasswordService } = require('../dist/auth/password.service');
const { User } = require('../dist/users/entities/user.entity');
const { Roles } = require('../dist/auth/decorators/roles.decorator');
const { AppController } = require('../dist/app.controller');
const { AppService } = require('../dist/app.service');
const { validationPipe } = require('../dist/config/validation');
const { jwtConfig } = require('../dist/auth/jwt.config');

// No AppModule, .env loading, MySQL connection, migrations, or live records.
const records = []; const questions = []; let failQuestion = false;
let failDatabase = false;
const repository = {
  create: data => Object.assign(new User(), data),
  async save(user) {
    if (failDatabase) throw new Error('simulated database failure');
    if (records.some(r => r.email.toLowerCase() === user.email.toLowerCase())) {
      throw { driverError: { code: 'ER_DUP_ENTRY' } };
    }
    user.userId = records.length + 1;
    records.push(user);
    return user;
  },
  createQueryBuilder() {
    let email;
    let selected = false;
    return {
      addSelect(field) { assert.equal(field, 'user.passwordHash'); selected = true; return this; },
      where(_sql, params) { email = params.email; return this; },
      async getOne() {
        if (failDatabase) throw new Error('simulated database failure');
        assert.equal(selected, true);
        return records.find(r => r.email === email) || null;
      },
    };
  },
  async findOne(options) {
    if (failDatabase) throw new Error('simulated database failure');
    const user = records.find(r => r.userId === options.where.userId);
    return user ? { userId: user.userId, role: user.role } : null;
  },
};
class FakeDatabaseModule {}
Global()(FakeDatabaseModule);
Module({ providers: [{ provide: DataSource, useValue: {
  async transaction(fn) { const count=records.length; const qcount=questions.length; try { return await fn({create:(t,v)=>Object.assign(new t(),v),save:async(t,v)=>{if(t===User)return repository.save(v);if(failQuestion)throw Error('question write failure');questions.push(v);return v}}); } catch(e) {records.length=count;questions.length=qcount;throw e;} },
  options: { type: 'mysql' }, entityMetadatas: [{ target: User }], getRepository: t => t.name === 'RevokedToken' ? {findOneBy: async()=>null} : repository,
} }], exports: [DataSource] })(FakeDatabaseModule);

// Test-only protected routes are never imported into the application.
class ProtectedProbe {
  identity(request) { return request.user; }
  staff() { return { allowed: true }; }
  admin() { return { allowed: true }; }
}
Controller('test-only')(ProtectedProbe);
for (const method of ['identity', 'staff', 'admin']) {
  Get(method)(ProtectedProbe.prototype, method, Object.getOwnPropertyDescriptor(ProtectedProbe.prototype, method));
}
Req()(ProtectedProbe.prototype, 'identity', 0);
Roles('Staff', 'Admin')(ProtectedProbe.prototype, 'staff', Object.getOwnPropertyDescriptor(ProtectedProbe.prototype, 'staff'));
Roles('Admin')(ProtectedProbe.prototype, 'admin', Object.getOwnPropertyDescriptor(ProtectedProbe.prototype, 'admin'));
process.env.JWT_SECRET = randomBytes(48).toString('hex');
class TestApp {}
Module({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), FakeDatabaseModule, AuthModule],
  controllers: [ProtectedProbe, AppController], providers: [AppService] })(TestApp);
let app, url, jwt, passwords;
const patient = { fullName: 'Test Patient', email: 'patient@example.test', phoneNumber: '09123456789', password: 'test-only-passphrase', securityQuestion:'What is the fictional phrase?', securityAnswer:'Blue Canoe' };
async function request(path, body, token) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(url + path, { method: body === undefined ? 'GET' : 'POST', headers,
    body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let data; try { data=JSON.parse(text); } catch { data=text; }
  return { status: response.status, data };
}
async function register() {
  const r = await request('/api/v1/auth/register', patient);
  assert.equal(r.status, 201);
  return records[0];
}
before(async () => {
  app = await NestFactory.create(TestApp, { logger: false });
  app.useGlobalPipes(validationPipe());
  await app.listen(0, '127.0.0.1');
  url = await app.getUrl();
  jwt = app.get(JwtService); passwords = app.get(PasswordService);
});
beforeEach(() => { records.length=0; questions.length=0; failDatabase=false; failQuestion=false; });
after(async () => { if (app) await app.close(); });

test('public default endpoint still returns Hello World!', async () => {
  const response=await request('/'); assert.equal(response.status,200); assert.equal(response.data,'Hello World!');
});
test('valid registration normalizes email/name, saves Patient, and never returns password fields', async () => {
  const r=await request('/api/v1/auth/register',{...patient,fullName:' Test Patient ',email:' PATIENT@EXAMPLE.TEST '});
  assert.equal(r.status,201); assert.equal(r.data.fullName,'Test Patient'); assert.equal(r.data.email,patient.email);
  assert.equal(r.data.role,'Patient'); assert.equal(r.data.userId,1);
  assert.deepEqual(Object.keys(r.data).sort(),['email','fullName','phoneNumber','role','userId']);
});
test('password hashes are salted, verify correctly, and fit existing VARCHAR(255)', async () => {
  await register(); const hash=records[0].passwordHash;
  assert.ok(hash !== patient.password && hash.startsWith('scrypt$')); assert.ok(hash.length<=255);
  assert.equal(await passwords.verify(patient.password,hash),true);
  assert.equal(await passwords.verify('wrong-password',hash),false);
  assert.ok(await passwords.hash(patient.password) !== hash);
  assert.equal(await passwords.verify(patient.password,'malformed'),false);
});
test('duplicate email returns 409, including case-normalized duplicate', async () => {
  await register(); const r=await request('/api/v1/auth/register',{...patient,email:'PATIENT@EXAMPLE.TEST'});
  assert.equal(r.status,409); assert.equal(records.length,1);
});
test('public registration rejects Staff/Admin and other injected fields', async () => {
  for(const extra of [{role:'Staff'},{role:'Admin'},{userId:99},{passwordHash:'injected'}]) {
    assert.equal((await request('/api/v1/auth/register',{...patient,...extra})).status,400);
  }
  assert.equal(records.length,0);
});
test('service also forces Patient for direct calls containing a role', async () => {
  const user=await app.get(AuthService).register({...patient,role:'Admin'}); assert.equal(user.role,'Patient');
});
test('invalid registration values return 400 without writing records', async () => {
  for(const patch of [{fullName:' '},{fullName:'x'.repeat(101)},{email:'invalid'},{phoneNumber:'abc'},
    {phoneNumber:'1'.repeat(16)},{password:'short'},{password:' '.repeat(10)},{password:123},{password:'x'.repeat(129)}]) {
    const r=await request('/api/v1/auth/register',{...patient,...patch}); assert.equal(r.status,400);
  }
  assert.equal((await request('/api/v1/auth/register',{})).status,400); assert.equal(records.length,0);
});
test('valid login returns a signed one-hour JWT with user ID and role, no password fields', async () => {
  await register(); const r=await request('/api/v1/auth/login',{email:patient.email,password:patient.password});
  assert.equal(r.status,200); assert.equal(typeof r.data.accessToken,'string'); assert.equal(r.data.expiresIn,3600);
  const payload=await jwt.verifyAsync(r.data.accessToken);
  assert.equal(payload.sub,1); assert.equal(payload.role,'Patient'); assert.equal(payload.exp-payload.iat,3600);
  assert.equal('passwordHash' in r.data.user,false); assert.equal('password' in payload,false);
  const protectedResult=await request('/test-only/identity',undefined,r.data.accessToken);
  assert.equal(protectedResult.status,200); assert.deepEqual(protectedResult.data,{userId:1,role:'Patient'});
});
test('unknown email and wrong password both return identical 401 messages', async () => {
  await register(); const wrong=await request('/api/v1/auth/login',{email:patient.email,password:'wrong'});
  const unknown=await request('/api/v1/auth/login',{email:'unknown@example.test',password:'wrong'});
  assert.equal(wrong.status,401); assert.equal(unknown.status,401); assert.equal(wrong.data.message,unknown.data.message);
});
test('malformed login data returns 400', async () => {
  for(const body of [{},{email:'invalid',password:'x'},{email:patient.email,password:5},{email:patient.email,password:'x',role:'Admin'}]) {
    assert.equal((await request('/api/v1/auth/login',body)).status,400);
  }
});
test('missing, malformed, forged, expired, and wrong-scope tokens return 401', async () => {
  await register();
  const valid=await jwt.signAsync({sub:1,role:'Patient'});
  const invalid=[undefined,'invalid',valid.slice(0,-5)+'abcde',
    await jwt.signAsync({sub:1,role:'Patient'},{expiresIn:-1}),
    await jwt.signAsync({sub:1,role:'Patient'},{secret:randomBytes(48).toString('hex')}),
    await jwt.signAsync({sub:1,role:'Patient'},{audience:'wrong'}),
    await jwt.signAsync({sub:1,role:'Patient'},{issuer:'wrong'}),
    await jwt.signAsync({sub:1,role:'Patient'},{algorithm:'HS384'}),
    await jwt.signAsync({sub:'1',role:'Patient'}),
    await jwt.signAsync({sub:1,role:'Owner'})];
  for(const token of invalid) assert.equal((await request('/test-only/identity',undefined,token)).status,401);
});
test('Patient is forbidden, Staff limited to Staff routes, and Admin allowed by explicit roles', async () => {
  const user=await register();
  for(const [role,staffStatus,adminStatus] of [['Patient',403,403],['Staff',200,403],['Admin',200,200]]) {
    user.role=role; const token=await jwt.signAsync({sub:1,role});
    assert.equal((await request('/test-only/staff',undefined,token)).status,staffStatus);
    assert.equal((await request('/test-only/admin',undefined,token)).status,adminStatus);
  }
});
test('guard uses current database role, and deleted users cannot authenticate', async () => {
  await register(); const token=await jwt.signAsync({sub:1,role:'Admin'});
  assert.equal((await request('/test-only/admin',undefined,token)).status,403);
  records.length=0; assert.equal((await request('/test-only/identity',undefined,token)).status,401);
});
test('database failures produce safe 503 responses', async () => {
  failDatabase=true;
  const registration=await request('/api/v1/auth/register',patient);
  assert.equal(registration.status,503); assert.equal(registration.data.message,'Registration is temporarily unavailable.');
  const login=await request('/api/v1/auth/login',{email:patient.email,password:patient.password});
  assert.equal(login.status,503); assert.equal(login.data.message,'Login is temporarily unavailable.');
});
test('JWT configuration rejects missing or short secrets', () => {
  assert.throws(()=>jwtConfig({get:()=>undefined}),/JWT_SECRET/);
  assert.throws(()=>jwtConfig({get:()=> 'short'}),/JWT_SECRET/);
});

test('registration saves a salted answer hash and question with the user',async()=>{await register();assert.equal(questions.length,1);assert.equal(questions[0].userId,records[0].userId);assert.equal(questions[0].question,patient.securityQuestion);assert.ok(await passwords.verify('blue canoe',questions[0].answerHash));assert.notEqual(questions[0].answerHash,await passwords.hash('blue canoe'));});
test('question write failure rolls back patient registration',async()=>{failQuestion=true;assert.equal((await request('/api/v1/auth/register',patient)).status,503);assert.equal(records.length,0);assert.equal(questions.length,0);});
test('question and answer required and bounded',async()=>{for(const patch of [{securityQuestion:undefined},{securityAnswer:undefined},{securityQuestion:' '},{securityAnswer:' '},{securityQuestion:'x'.repeat(201)},{securityAnswer:'x'.repeat(129)}])assert.equal((await request('/api/v1/auth/register',{...patient,...patch})).status,400);assert.equal(records.length,0);});
