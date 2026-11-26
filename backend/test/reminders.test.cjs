require('reflect-metadata');
const {test}=require('node:test');const assert=require('node:assert/strict');
const {ReminderWorker}=require('../dist/notifications/reminder-worker.service');
const {appointmentTime,appointmentMessage}=require('../dist/notifications/appointment-time');
const {Appointment}=require('../dist/appointments/entities/appointment.entity');const {Schedule}=require('../dist/schedules/entities/schedule.entity');
const now=new Date('2026-12-09T01:00:00Z');
function fixture(status='Confirmed',date='2026-12-10',time='09:00:00'){
 let rows=[],tail=Promise.resolve(); const a={appointmentId:1,scheduleId:1,appointmentStatus:status};
 const manager={async findOne(entity,o){if(entity===Appointment){assert.equal(o.lock.mode,'pessimistic_write');return a}if(entity===Schedule){assert.equal(o.lock.mode,'pessimistic_read');return {scheduleDate:date,scheduleTime:time}}return rows[0]??null},create:(e,v)=>v,async save(e,v){rows.push(v)}};
 const db={getRepository:()=>({find:async()=>a.appointmentStatus==='Confirmed'?[a]:[]}),transaction:async(isolation,fn)=>{assert.equal(isolation,'READ COMMITTED');const previous=tail;let unlock;tail=new Promise(r=>unlock=r);await previous;try{return await fn(manager)}finally{unlock()}}};
 const config={get:()=>undefined};return {db,config,rows,a,worker:new ReminderWorker(db,config)};
}
test('Manila DATE/TIME conversion and readable message',()=>{assert.equal(appointmentTime('2026-12-10','09:00:00').toISOString(),'2026-12-10T01:00:00.000Z');assert.equal(appointmentMessage('Reminder','General Consultation','2026-12-10','09:00:00'),'Reminder: You have a General Consultation appointment on December 10, 2026, at 9:00 AM.');assert.match(appointmentMessage('Confirmation','Checkup','2026-12-10','00:00:00'),/^Confirmation:.*12:00 AM/)});
test('invalid schedule date/time rejected',()=>{for(const [d,t] of [['2026-02-30','09:00:00'],['bad','09:00:00'],['2026-12-10','25:00:00'],['2026-12-10','-01:00:00']])assert.equal(appointmentTime(d,t),null)});
test('Confirmed at exact 24 hour boundary creates Reminder',async()=>{const f=fixture();assert.equal(await f.worker.runOnce(now),1);assert.deepEqual(f.rows,[{appointmentId:1,notificationType:'Reminder'}])});
test('before window creates none, entering window creates one',async()=>{const f=fixture();assert.equal(await f.worker.runOnce(new Date(now.getTime()-1)),0);assert.equal(await f.worker.runOnce(now),1)});
test('past and exact appointment instant create no reminder',async()=>{for(const date of [new Date('2026-12-10T01:00:00Z'),new Date('2026-12-10T01:00:01Z')])assert.equal(await fixture().worker.runOnce(date),0)});
test('Pending Cancelled Completed excluded',async()=>{for(const status of ['Pending','Cancelled','Completed'])assert.equal(await fixture(status).worker.runOnce(now),0)});
test('late staff confirmation is found on next check',async()=>{const f=fixture('Pending');assert.equal(await f.worker.runOnce(now),0);f.a.appointmentStatus='Confirmed';assert.equal(await f.worker.runOnce(new Date(now.getTime()+3600000)),1)});
test('duplicate prevention persists after worker restart',async()=>{const f=fixture();await f.worker.runOnce(now);assert.equal(await f.worker.runOnce(now),0);assert.equal(await new ReminderWorker(f.db,f.config).runOnce(now),0);assert.equal(f.rows.length,1)});
test('concurrent workers serialize and same worker avoids overlap',async()=>{const f=fixture();await Promise.all([f.worker.runOnce(now),f.worker.runOnce(now),new ReminderWorker(f.db,f.config).runOnce(now)]);assert.equal(f.rows.length,1)});
test('invalid clock and unavailable database safely handled',async()=>{const f=fixture();assert.equal(await f.worker.runOnce(new Date('bad')),0);f.db.getRepository=()=>{throw new Error('private database credential')};let logged='';f.worker.logger.warn=m=>logged=m;assert.equal(await f.worker.runOnce(now),0);assert.ok(!logged.includes('credential'));assert.match(logged,/could not finish/)});
test('worker disabled by default, enabled lifecycle and shutdown',async()=>{const f=fixture();f.worker.onApplicationBootstrap();assert.equal(f.worker.timer,undefined);f.config.get=()=> 'true';let calls=0;f.worker.runOnce=async()=>{calls++;return 0};f.worker.onApplicationBootstrap();assert.equal(calls,1);assert.equal(f.worker.timer._idleTimeout,60000);await f.worker.onModuleDestroy();assert.equal(f.worker.timer._destroyed,true)});
test('missing or invalid schedule cannot produce a reminder',async()=>{const f=fixture('Confirmed','2026-02-30');assert.equal(await f.worker.runOnce(now),0);await f.worker.onModuleDestroy();assert.equal(await f.worker.runOnce(now),0)});

const {NotificationsService}=require('../dist/notifications/notifications.service');
test('notification details keep ownership query and expose only approved fields',async()=>{
 const repository={async find(o){assert.equal(o.where.appointment.userId,7);assert.equal(o.select.appointment.user,undefined);assert.equal(o.relations.appointment.schedule.service,true);return [{notificationId:1,appointmentId:2,notificationType:'Reminder',sentAt:new Date(),private:'hidden',appointment:{user:{passwordHash:'hidden'},schedule:{scheduleDate:'2026-12-10',scheduleTime:'09:00:00',service:{serviceName:'Checkup'}}}}]}};
 const [n]=await new NotificationsService(repository).findAll({userId:7,role:'Patient'});assert.deepEqual(Object.keys(n).sort(),['appointmentId','message','notificationId','notificationType','scheduleDate','scheduleTime','sentAt','serviceName']);assert.equal(n.message,'Reminder: You have a Checkup appointment on December 10, 2026, at 9:00 AM.');assert.ok(!JSON.stringify(n).includes('hidden'));
});
test('Staff and Admin detail reads retain unscoped access and Confirmation support',async()=>{for(const role of ['Staff','Admin']){const service=new NotificationsService({async find(o){assert.deepEqual(o.where,{});return [{notificationId:1,appointmentId:1,notificationType:'Confirmation',sentAt:new Date(),appointment:{schedule:{scheduleDate:'2026-12-10',scheduleTime:'09:00:00',service:{serviceName:'Checkup'}}}}]}});assert.match((await service.findAll({userId:1,role}))[0].message,/^Confirmation:/)}});
test('unavailable notification data returns a safe error',async()=>{await assert.rejects(()=>new NotificationsService({find:async()=>{throw new Error('private SQL')}}).findAll({userId:1,role:'Patient'}),e=>e.getStatus()===503&&!e.message.includes('private'))});
