const {spawn}=require('node:child_process');const path=require('node:path');
if(require('node:fs').existsSync(path.resolve(__dirname,'../.env'))) process.loadEnvFile(path.resolve(__dirname,'../.env'));
if(process.env.NODE_ENV==='production'){console.error('Development startup is unavailable in production.');process.exit(1);}
const root=path.resolve(__dirname,'../..');const env={...process.env,NODE_ENV:'development',npm_config_cache:path.join(root,'npm-cache'),TEMP:path.join(root,'.tmp'),TMP:path.join(root,'.tmp')};
const child=spawn(process.execPath,[require.resolve('@nestjs/cli/bin/nest.js'),'start','--watch'],{cwd:path.resolve(__dirname,'..'),env,stdio:'inherit',windowsHide:true});child.on('exit',code=>process.exitCode=code??0);
