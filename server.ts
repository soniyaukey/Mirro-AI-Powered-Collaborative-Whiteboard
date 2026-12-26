import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app=express();
const httpServer=createServer(app);
const io=new Server(httpServer,{cors:{origin:'*'}});
const port=Number(process.env.PORT||3001);
const jwtSecret=process.env.JWT_SECRET||'mirro-development-secret';
app.use(cors());app.use(express.json());
const users=new Map<string,{id:string;name:string;email:string;passwordHash:string}>();
const boards=new Map<string,{id:string;title:string;ownerId:string;objects:unknown[]}>();
boards.set('board-1',{id:'board-1',title:'Product Sprint',ownerId:'demo',objects:[]});
const loginSchema=z.object({email:z.string().email(),password:z.string().min(6)});

app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
app.post('/api/auth/register',async(req,res)=>{
  const parsed=loginSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'A valid email and 6-character password are required'});
  if(users.has(parsed.data.email))return res.status(409).json({error:'Email already registered'});
  const id=`user-${users.size+1}`,name=parsed.data.email.split('@')[0];
  users.set(parsed.data.email,{id,name,email:parsed.data.email,passwordHash:await bcrypt.hash(parsed.data.password,10)});
  const token=jwt.sign({sub:id,email:parsed.data.email},jwtSecret,{expiresIn:'7d'});
  return res.status(201).json({token,user:{id,name,email:parsed.data.email}});
});
app.post('/api/auth/login',async(req,res)=>{
  const parsed=loginSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'A valid email and 6-character password are required'});
  const existing=users.get(parsed.data.email);
  if(existing&&!(await bcrypt.compare(parsed.data.password,existing.passwordHash)))return res.status(401).json({error:'Invalid credentials'});
  const id=existing?.id||`guest-${Date.now()}`,name=existing?.name||parsed.data.email.split('@')[0];
  const token=jwt.sign({sub:id,email:parsed.data.email},jwtSecret,{expiresIn:'7d'});
  return res.json({token,user:{id,name,email:parsed.data.email}});
});
app.get('/api/boards',(_req,res)=>res.json([...boards.values()].map(({id,title,ownerId})=>({id,title,ownerId}))));
app.get('/api/boards/:id',(req,res)=>{const board=boards.get(req.params.id);if(!board)return res.status(404).json({error:'Board not found'});return res.json(board)});
app.post('/api/boards',(req,res)=>{const title=typeof req.body.title==='string'&&req.body.title.trim()?req.body.title.trim():'Untitled board';const board={id:`board-${Date.now()}`,title,ownerId:'demo',objects:[]};boards.set(board.id,board);return res.status(201).json(board)});
app.patch('/api/boards/:id',(req,res)=>{const board=boards.get(req.params.id);if(!board)return res.status(404).json({error:'Board not found'});if(Array.isArray(req.body.objects))board.objects=req.body.objects;if(typeof req.body.title==='string')board.title=req.body.title;io.to(req.params.id).emit('board:update',board.objects);return res.json(board)});

io.on('connection',socket=>{
  socket.on('board:join',(boardId:string)=>socket.join(boardId));
  socket.on('board:update',(objects:unknown[])=>socket.broadcast.emit('board:update',objects));
});
const dirname=path.dirname(fileURLToPath(import.meta.url));
const distDir=path.join(dirname,'dist');
app.use(express.static(distDir));
app.use((_req,res)=>{
  if(process.env.NODE_ENV==='production')return res.sendFile(path.join(distDir,'index.html'));
  return res.status(404).json({error:'Not found'});
});
httpServer.listen(port,()=>console.log(`Mirro is running at http://localhost:${port}`));
