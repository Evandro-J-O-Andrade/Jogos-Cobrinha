'use strict';
(() => {
    const $=id=>document.getElementById(id);
    const E=LunarArcade;
    const ctx=$('display').getContext('2d');
    const gameNames={snake:'Cobrinha Lunar',blocks:'Blocos da Lua',ship:'Patrulha Estelar'};
    const help={
        blocks:'← → para mover, ↑ para girar, ↓ para descer e Espaço para soltar. P pausa.',
        ship:'Setas ou WASD para pilotar. Segure Espaço para disparar. P pausa.'
    };
    const actions={
        blocks:[['left','←'],['rotate','Girar'],['right','→'],['down','Descer'],['drop','Soltar']],
        ship:[['left','←'],['up','↑'],['down','↓'],['right','→'],['fire','Disparar']]
    };
    const comments={line:'Bela linha! O cristal voltou a brilhar.',hit:'Alvo atingido!',wave:'Céu limpo! Vem outra frota.',damage:'Escudos abalados! Continue pilotando.'};
    const palettes=['#b7b3ef','#d4a7f4','#f4d7a6','#8adedc'];
    const stars=Array.from({length:65},(_,i)=>({x:(i*71+i*i*13)%487,y:(i*91+i*i*17)%541,r:i%9===0?2:1}));
    const shipSprite=['0001000','0002000','0012100','0123210','1123211','1022201','0004000'];
    const foeSprite=['0100010','0011100','0111110','1101011','0111110','0100010'];
    let mode=null, phase='menu', state=null,frame=0,previous=0,elapsed=0,poseTime=0,enabled=false,sound;
    const held=new Set();
    function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function pixel(c,pattern,x,y,scale,colors){
        pattern.forEach((row,dy)=>Array.from(row).forEach((v,dx)=>{
            if(v!=='0')rect(c,Math.round(x+dx*scale),Math.round(y+dy*scale),scale,scale,colors[Number(v)-1]);
        }));
    }
    function block(c,x,y,size,color){
        rect(c,x+1,y+1,size-2,size-2,color);
        rect(c,x+2,y+2,size-4,2,'#fff8');rect(c,x+2,y+3,2,size-5,'#fff4');
        rect(c,x+2,y+size-4,size-4,2,'#251d444d');
    }
    function sky(c,width,height,t=0){
        const gradient=c.createLinearGradient(0,0,width,height);
        gradient.addColorStop(0,'#171629');gradient.addColorStop(1,'#35233e');
        c.fillStyle=gradient;c.fillRect(0,0,width,height);
        for(const s of stars)rect(c,s.x/487*width,(s.y/541*height+t*14)%height,s.r,s.r,palettes[s.x%4]);
    }
    function preview(card){
        const c=card.querySelector('canvas').getContext('2d');
        sky(c,320,146);
        if(card.dataset.game==='snake'){
            [[4,6],[5,6],[6,6],[7,6],[7,5],[7,4],[8,4],[9,4],[10,4]].forEach(([x,y],i)=>block(c,x*17,10+y*15,16,i===8?'#e1f8a0':'#84d89b'));
            rect(c,226,67,12,12,'#ef92b4');rect(c,231,64,4,4,'#91db95');
        }else if(card.dataset.game==='blocks'){
            [[4,1,3],[7,4,1],[1,4,6],[6,6,4],[3,5,2],[9,5,7]].forEach(([x,y,n])=>E.matrix(n).forEach((row,dy)=>row.forEach((v,dx)=>{
                if(v)block(c,(x+dx)*20,7+(y+dy)*16,16,E.colors[v]);
            })));
        }else{
            [70,130,190,250].forEach((x,i)=>pixel(c,foeSprite,x,30+(i%2)*10,3,['#e89aba']));
            rect(c,155,77,3,10,'#a0e8ed');pixel(c,shipSprite,141,92,4,['#8bb6e3','#c3eff1','#dbacfa','#f4bc7d']);
        }
    }
    function drawBlocks(){
        const size=23, ox=66, oy=40;
        sky(ctx,480,540);rect(ctx,ox-2,oy-2,234,464,'#726588');rect(ctx,ox,oy,230,460,'#131427');
        for(let y=0;y<20;y++)for(let x=0;x<10;x++){
            const value=state.board[y][x];
            if(value)block(ctx,ox+x*size,oy+y*size,size,E.colors[value]);
            else rect(ctx,ox+x*size,oy+y*size,1,1,'#57506a');
        }
        let floor=state.y;
        while(E.fits(state,state.piece,state.x,floor+1))floor++;
        state.piece.forEach((row,y)=>row.forEach((v,x)=>{
            if(!v)return;
            ctx.strokeStyle='#a790bd';ctx.strokeRect(ox+(state.x+x)*size+2,oy+(floor+y)*size+2,size-4,size-4);
            block(ctx,ox+(state.x+x)*size,oy+(state.y+y)*size,size,E.colors[v]);
        }));
        ctx.fillStyle='#ddc6e9';ctx.font='16px sans-serif';ctx.fillText('Próxima',328,69);
        E.matrix(state.next).forEach((row,y)=>row.forEach((v,x)=>{if(v)block(ctx,326+x*21,86+y*21,21,E.colors[v]);}));
    }
    function drawShip(){
        sky(ctx,480,540,elapsed);
        for(const e of state.enemies)pixel(ctx,foeSprite,e.x-14,e.y-12,4,[e.kind?'#8fcae8':'#ef9eb3']);
        for(const shot of state.shots)rect(ctx,shot.x-2,shot.y-6,4,14,'#b8f6f4');
        for(const shot of state.enemyShots)rect(ctx,shot.x-3,shot.y-4,6,8,'#ffbe7d');
        if(!state.invincible||Math.floor(elapsed*12)%2===0)pixel(ctx,shipSprite,state.x-14,state.y-14,4,['#8bb6e3','#c3eff1','#dbacfa','#f4bc7d']);
    }
    function best(){
        try{return Number(localStorage.getItem('charisma.arcade.'+mode))||0;}catch{return 0;}
    }
    function soundEffect(event){
        if(!enabled||!sound||sound.state!=='running')return;
        const notes={shot:[540,.07],line:[720,.22],lock:[165,.06],hit:[225,.13],damage:[95,.25],wave:[825,.26]};
        if(!notes[event])return;
        const [hz,len]=notes[event],osc=sound.createOscillator(),gain=sound.createGain(),t=sound.currentTime;
        osc.type=mode==='blocks'?'triangle':'sawtooth';osc.frequency.setValueAtTime(hz,t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(35,hz*(event==='line'||event==='wave'?1.8:.48)),t+len);
        gain.gain.setValueAtTime(.04,t);gain.gain.exponentialRampToValueAtTime(.0001,t+len);
        osc.connect(gain);gain.connect(sound.destination);osc.start(t);osc.stop(t+len);
    }
    function feedback(){
        const event=state.event;state.event='';
        if(!event)return;
        soundEffect(event);
        if(comments[event]){
            $('comment').textContent=comments[event];
            $('companion').dataset.pose=event==='damage'?'guard':'cast';poseTime=elapsed+.65;
        }
    }
    function hud(){
        $('score').textContent=state.score;$('stage').textContent=state.level;
        $('extra').textContent=mode==='blocks'?state.lines:state.lives;
    }
    function overlay(title,copy,action){
        $('veil').hidden=false;$('phase-name').textContent=title;$('phase-copy').textContent=copy;
        $('play').textContent=action;$('pause').disabled=true;$('play').focus();
    }
    function stop(){cancelAnimationFrame(frame);held.clear();}
    function pause(){
        if(phase!=='running')return;
        phase='paused';stop();overlay('Pausa','Retome a partida quando quiser.','Continuar');
    }
    function loop(now){
        if(phase!=='running')return;
        const dt=Math.min((now-previous)/1000,.05);previous=now;elapsed+=dt;
        if(mode==='blocks')E.blockTick(state,dt);else E.shipTick(state,dt,held);
        feedback();hud();
        if(elapsed>=poseTime)$('companion').dataset.pose='';
        if(mode==='blocks')drawBlocks();else drawShip();
        if(state.ended){
            phase='ended';stop();const record=Math.max(best(),state.score);
            try{localStorage.setItem('charisma.arcade.'+mode,record);}catch{}
            $('best').textContent=record;overlay('Fim de partida',state.score+' pontos','Jogar de novo');return;
        }
        frame=requestAnimationFrame(loop);
    }
    function setup(){
        state=mode==='blocks'?E.blocks():E.ship();
        elapsed=0;poseTime=0;$('companion').dataset.pose='';
        $('comment').textContent=mode==='blocks'?'Vou acompanhar seus encaixes.':'Protejo sua retaguarda, piloto!';
        hud();$('best').textContent=best();
        if(mode==='blocks')drawBlocks();else drawShip();
    }
    function play(){
        if(phase==='ended')setup();
        phase='running';$('veil').hidden=true;$('pause').disabled=false;previous=performance.now();
        frame=requestAnimationFrame(loop);
    }
    function controls(){
        $('controls').replaceChildren();
        for(const [action,label] of actions[mode]){
            const b=document.createElement('button');b.textContent=label;
            b.setAttribute('aria-label',({left:'Esquerda',right:'Direita',up:'Subir',down:'Descer'})[action]||label);
            if(mode==='blocks')b.onclick=()=>{if(phase==='running')E.blockMove(state,action);};
            else{
                b.onpointerdown=e=>{if(phase==='running'){b.setPointerCapture(e.pointerId);held.add(action);}};
                b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>held.delete(action);
            }
            $('controls').append(b);
        }
    }
    function open(game){
        mode=game;phase='ready';$('hub').hidden=true;$('session').hidden=false;
        $('game-name').textContent=gameNames[mode];$('snake-host').hidden=game!=='snake';
        $('cabinet').hidden=game==='snake';$('mute').hidden=game==='snake';
        if(game==='snake'){
            const iframe=document.createElement('iframe');iframe.title='Cobrinha Lunar e Clássica';
            if(window.lunarSnakeDocument)iframe.srcdoc=window.lunarSnakeDocument;
            else iframe.src='assets/html/index.html?arcade=1';
            $('snake-host').replaceChildren(iframe);return;
        }
        $('stage-label').textContent=mode==='blocks'?'Nível':'Onda';
        $('extra-label').textContent=mode==='blocks'?'Linhas':'Vidas';
        $('help').textContent=help[mode];controls();setup();
        overlay(gameNames[mode],mode==='blocks'?'Complete linhas horizontais para avançar.':'Destrua a frota antes que ela alcance a base.','Começar');
    }
    function home(){
        const current=mode;stop();mode=null;phase='menu';$('session').hidden=true;$('hub').hidden=false;
        $('snake-host').replaceChildren();document.querySelector('[data-game="'+current+'"]').focus();
    }
    for(const c of document.querySelectorAll('[data-game]')){preview(c);c.onclick=()=>open(c.dataset.game);}
    $('home').onclick=home;$('play').onclick=play;$('pause').onclick=pause;
    $('mute').onclick=async()=>{
        if(!enabled){
            try{sound??=new (window.AudioContext||window.webkitAudioContext)();await sound.resume();}catch{return;}
        }
        enabled=!enabled;$('mute').setAttribute('aria-pressed',String(enabled));
        $('mute').textContent=enabled?'Silenciar':'Ativar som';if(enabled)soundEffect('line');
    };
    const keyMap={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down',' ':'fire'};
    window.addEventListener('keydown',event=>{
        if(!mode||mode==='snake'||event.ctrlKey||event.altKey||event.metaKey)return;
        if(event.key==='Escape'||event.key.toLowerCase()==='p'){
            if(event.repeat)return;
            if(phase==='running')pause();else if(phase==='paused')play();return;
        }
        if(phase!=='running')return;
        const action=keyMap[event.key]||keyMap[event.key.toLowerCase()];if(!action)return;
        event.preventDefault();
        if(mode==='blocks'){
            if(action==='fire'&&event.repeat)return;
            E.blockMove(state,action==='up'?'rotate':action==='fire'?'drop':action);
        }else held.add(action);
    });
    window.addEventListener('keyup',e=>held.delete(keyMap[e.key]||keyMap[e.key.toLowerCase()]));
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
})();
