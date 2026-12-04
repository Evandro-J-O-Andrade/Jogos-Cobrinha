'use strict';
const LunarArcade = (() => {
    const shapes = [
        ['1111'], ['11','11'], ['010','111'], ['011','110'],
        ['110','011'], ['100','111'], ['001','111']
    ];
    const colors = ['','#74ebed','#f6cf74','#ce93f4','#8ce69f','#f695ad','#85a5ef','#eaa379'];
    function matrix(type) {
        return shapes[type-1].map(row => Array.from(row, digit => Number(digit)*type));
    }
    function nextType(s) {
        if (!s.bag.length) {
            s.bag = [1,2,3,4,5,6,7];
            for (let i=6;i>0;i--) {
                const j=Math.floor(s.random()*(i+1));
                [s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]];
            }
        }
        return s.bag.pop();
    }
    function fits(s,m,x,y) {
        return m.every((row,dy) => row.every((v,dx) => !v || (
            x+dx>=0 && x+dx<10 && y+dy>=0 && y+dy<20 && !s.board[y+dy][x+dx]
        )));
    }
    function spawn(s) {
        s.piece=matrix(s.next); s.next=nextType(s);
        s.x=Math.floor((10-s.piece[0].length)/2); s.y=0;
        s.ended=!fits(s,s.piece,s.x,s.y);
    }
    function blocks(random=Math.random) {
        const s={board:Array.from({length:20},()=>Array(10).fill(0)),bag:[],random,
            lines:0,score:0,level:1,clock:0,ended:false,event:''};
        s.next=nextType(s); spawn(s);
        return s;
    }
    function descend(s) {
        if (fits(s,s.piece,s.x,s.y+1)) {s.y++;return true;}
        s.piece.forEach((row,dy)=>row.forEach((v,dx)=>{if(v)s.board[s.y+dy][s.x+dx]=v;}));
        const kept=s.board.filter(row=>row.includes(0));
        const lines=20-kept.length;
        s.board=[...Array.from({length:lines},()=>Array(10).fill(0)),...kept];
        s.score+=[0,100,300,500,800][lines]*s.level;
        s.lines+=lines; s.level=1+Math.floor(s.lines/8); s.clock=0;
        s.event=lines?'line':'lock'; spawn(s);
        return false;
    }
    function blockMove(s,action) {
        if(s.ended)return;
        if(action==='left'||action==='right'){
            const x=s.x+(action==='left'?-1:1);
            if(fits(s,s.piece,x,s.y))s.x=x;
        } else if(action==='rotate'){
            const rotated=s.piece[0].map((_,i)=>s.piece.map(row=>row[i]).reverse());
            for(const offset of [0,-1,1,-2,2]){
                if(fits(s,rotated,s.x+offset,s.y)){s.x+=offset;s.piece=rotated;break;}
            }
        } else if(action==='down') {
            if(descend(s))s.score++;
            s.clock=0;
        } else if(action==='drop'){
            while(fits(s,s.piece,s.x,s.y+1)){s.y++;s.score+=2;}
            descend(s);
        }
    }
    function blockTick(s,dt) {
        if(s.ended)return;
        s.clock+=dt;
        if(s.clock>=Math.max(.1,.74-(s.level-1)*.065)){s.clock=0;descend(s);}
    }
    function fleet(s) {
        s.enemies=[];s.enemyShots=[];s.shots=[];s.direction=1;s.fireTimer=1.4;
        const rows=Math.min(5,2+Math.floor((s.level-1)/2));
        for(let row=0;row<rows;row++)for(let col=0;col<7;col++){
            s.enemies.push({x:70+col*51,y:56+row*38,kind:row%2});
        }
    }
    function ship(random=Math.random) {
        const s={x:240,y:482,score:0,level:1,lives:3,invincible:1.4,
            reload:0,ended:false,event:'',random};
        fleet(s);
        return s;
    }
    function shipTick(s,dt,keys) {
        if(s.ended)return;
        const dx=Number(keys.has('right'))-Number(keys.has('left'));
        const dy=Number(keys.has('down'))-Number(keys.has('up'));
        const speed=260*dt/(Math.hypot(dx,dy)||1);
        s.x=Math.max(15,Math.min(465,s.x+dx*speed));
        s.y=Math.max(225,Math.min(517,s.y+dy*speed));
        s.invincible=Math.max(0,s.invincible-dt);s.reload-=dt;
        if(keys.has('fire')&&s.reload<=0){s.shots.push({x:s.x,y:s.y-18});s.reload=.2;s.event='shot';}
        for(const shot of s.shots)shot.y-=450*dt;
        const shift=(26+s.level*7)*dt*s.direction;
        if(s.enemies.some(e=>e.x+shift<18||e.x+shift>462)){
            s.direction*=-1;
            for(const e of s.enemies)e.y+=11;
        } else for(const e of s.enemies)e.x+=shift;
        for(const shot of s.shots){
            const i=s.enemies.findIndex(e=>Math.abs(e.x-shot.x)<17&&Math.abs(e.y-shot.y)<13);
            if(i!==-1){s.enemies.splice(i,1);shot.y=-100;s.score+=100;s.event='hit';}
        }
        s.shots=s.shots.filter(shot=>shot.y>-5);
        if(!s.enemies.length){s.level++;s.score+=250;fleet(s);s.event='wave';return;}
        s.fireTimer-=dt;
        if(s.fireTimer<=0){
            const e=s.enemies[Math.floor(s.random()*s.enemies.length)];
            s.enemyShots.push({x:e.x,y:e.y+10});
            s.fireTimer=Math.max(.35,1.25-s.level*.06);
        }
        for(const shot of s.enemyShots)shot.y+=(165+s.level*10)*dt;
        if(!s.invincible && (s.enemyShots.some(b=>Math.abs(s.x-b.x)<14&&Math.abs(s.y-b.y)<16) ||
            s.enemies.some(e=>Math.abs(s.x-e.x)<20&&Math.abs(s.y-e.y)<18))){
            s.lives--;s.event='damage';s.invincible=1.8;s.x=240;s.y=482;s.enemyShots=[];
        }
        s.enemyShots=s.enemyShots.filter(b=>b.y<545);
        s.ended=s.lives<=0||s.enemies.some(e=>e.y>=505);
    }
    return {matrix,colors,blocks,blockTick,blockMove,fits,ship,shipTick};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=LunarArcade;
