/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Target, Shield, ArrowLeft, RotateCcw, Zap } from 'lucide-react';
import { GameMode, Difficulty, LEVELS } from './types';

export default function App() {
  // Game State
  const [config, setConfig] = useState({ mode: GameMode.None, diff: Difficulty.None, score: 0, balls: 5 });
  const [st, setSt] = useState({ 
    active: false, 
    stage: 0, 
    ballX: 50, 
    ballY: 50, 
    keeperX: 50, 
    dx: 1, 
    dy: 1, 
    pwr: 0, 
    dpwr: 1,
    targetX: 50,
    targetY: 50,
    ballRot: 0
  });
  const [message, setMessage] = useState({ text: '', color: '', visible: false });
  const [screenShake, setScreenShake] = useState(false);
  
  // Refs for Game Loop (Performance)
  const stateRef = useRef(st);
  const configRef = useRef(config);
  const loopRef = useRef<number>(0);

  // Sync refs with state
  useEffect(() => { stateRef.current = st; }, [st]);
  useEffect(() => { configRef.current = config; }, [config]);

  // UI Helpers
  const showMsg = (text: string, color: string) => {
    setMessage({ text, color, visible: true });
    setTimeout(() => setMessage(prev => ({ ...prev, visible: false })), 1500);
  };

  const triggerShake = () => {
    setScreenShake(true);
    setTimeout(() => setScreenShake(false), 300);
  };

  // Game Logic Functions
  const [zoom, setZoom] = useState(1);
  const [camY, setCamY] = useState(0);
  const [focusX, setFocusX] = useState(0);

  const resetRound = useCallback(() => {
    if (configRef.current.balls <= 0) {
      setSt(prev => ({ ...prev, active: false }));
      return;
    }

    setZoom(1);
    setCamY(0);
    setFocusX(0);

    setSt(prev => ({
      ...prev,
      stage: configRef.current.mode === GameMode.Shooter ? 1 : 0,
      pwr: 0,
      ballX: 50,
      ballY: 50,
      keeperX: 50,
      dx: 1,
      dy: 1,
      targetX: 50,
      targetY: 50,
      ballRot: 0
    }));

    if (configRef.current.mode === GameMode.Keeper) {
      setTimeout(prepAiShoot, 1200);
    }
  }, []);

  const resolveRound = (isSuccess: boolean, msg: string) => {
    const isKeeperMode = configRef.current.mode === GameMode.Keeper;
    const finalMsg = isKeeperMode 
      ? (isSuccess ? "¡ATAJADA!" : "¡GOLAZO EN CONTRA!") 
      : msg;
    
    showMsg(finalMsg, isSuccess ? '#f1c40f' : '#e74c3c');
    
    if (isSuccess && !isKeeperMode) triggerShake();
    if (!isSuccess && isKeeperMode) triggerShake(); 

    setTimeout(() => {
      // Award 200 points for saves in Keeper Mode as requested
      const pointsAdded = isSuccess 
        ? (isKeeperMode ? 200 : LEVELS[configRef.current.diff].points) 
        : 0;

      setConfig(prev => ({
        ...prev,
        score: prev.score + pointsAdded,
        balls: prev.balls - 1
      }));
      resetRound();
    }, 1500);
  };

  const dive = (x: number) => {
    // Keeper movement check: only if mode is Keeper and game is in active shoot phases
    if (configRef.current.mode === GameMode.Keeper && (stateRef.current.stage === 4 || stateRef.current.stage === 5)) {
      setSt(prev => ({ ...prev, keeperX: x }));
    }
  };

  const prepAiShoot = () => {
    const tx = 25 + Math.random() * 50;
    const ty = 20 + Math.random() * 30;
    const cur = LEVELS[configRef.current.diff];

    // Stage 4: AI preparing/Hint phase
    setSt(prev => ({ ...prev, stage: 4, targetX: tx, targetY: ty }));

    setTimeout(() => {
      if (!stateRef.current.active) return;
      
      // Stage 5: Ball in flight
      // Dynamic camera focus based on horizontal target
      const fX = (tx - 50) * 0.5;
      setFocusX(fX);
      setZoom(1.2);
      setCamY(60);
      setSt(prev => ({ ...prev, stage: 5, ballX: tx, ballY: ty })); 
      
      setTimeout(() => {
        const { keeperX, active } = stateRef.current;
        if (!active) return;

        setSt(prev => ({ ...prev, stage: 0 }));
        setZoom(1);
        setCamY(0);
        
        // Accurate detection: Split the goal into 3 strict zones
        // Left: < 40, Center: 40-60, Right: > 60
        let shotZone = 'center';
        if (tx < 40) shotZone = 'left';
        else if (tx > 60) shotZone = 'right';

        let keeperZone = 'center';
        if (keeperX <= 30) keeperZone = 'left';
        else if (keeperX >= 70) keeperZone = 'right';

        const isSaved = shotZone === keeperZone;
        
        resolveRound(isSaved, "");
      }, 450);
    }, cur.hintTime);
  };

  const executePhysicsShot = () => {
    const { ballX, ballY, pwr } = stateRef.current;
    const cur = LEVELS[configRef.current.diff];
    
    let finalX = ballX;
    let finalY = ballY;
    let msg = "";

    const fX = (finalX - 50) * 0.6;
    setFocusX(fX);
    setZoom(1.25);
    setCamY(70);

    if (pwr > 85) {
      finalY = -25;
      msg = "¡A LAS NUBES!";
    } else if (pwr < 30) {
      finalY = 60;
      msg = "TIRO DÉBIL";
    } else {
      // Check for perfect shot (75%)
      if (Math.abs(pwr - 75) < 3) {
        msg = "¡PRECISO!";
      }
      
      let errorMargin = Math.abs(pwr - 75);
      if (errorMargin > 5) {
        finalX += (Math.random() - 0.5) * errorMargin;
        finalY += (Math.random() - 0.5) * errorMargin;
      }
    }

    setSt(prev => ({ ...prev, stage: 5, ballX: finalX, ballY: finalY }));

    setTimeout(() => {
      if (msg === "¡A LAS NUBES!") {
        resolveRound(false, msg);
      } else if (msg === "TIRO DÉBIL") {
        setSt(prev => ({ ...prev, keeperX: finalX })); 
        resolveRound(false, "¡ATAJADA FÁCIL!");
      } else {
        const luck = Math.random();
        if (luck < cur.aiPower) {
          setSt(prev => ({ ...prev, keeperX: finalX })); 
          resolveRound(false, "¡PARADÓN DEL PORTERO!");
        } else {
          setSt(prev => ({ ...prev, keeperX: finalX > 50 ? 30 : 70 }));
          const isGoal = (finalX > 22 && finalX < 78 && finalY > 15 && finalY < 55);
          resolveRound(isGoal, isGoal ? "¡GOLAZO!" : "¡FUERA!");
        }
      }
    }, 450);
  };

  // Game Loop
  useEffect(() => {
    const loop = () => {
      const { active, stage } = stateRef.current;
      if (!active || stage === 0 || stage > 3) {
        loopRef.current = requestAnimationFrame(loop);
        return;
      }

      const cur = LEVELS[configRef.current.diff];
      
      setSt(prev => {
        let { ballX, ballY, pwr, dx, dy, dpwr, ballRot } = prev;
        
        if (stage === 1) {
          ballX += dx * cur.speed;
          if (ballX > 78 || ballX < 22) dx *= -1;
        } else if (stage === 2) {
          ballY += dy * cur.speed;
          if (ballY > 55 || ballY < 15) dy *= -1;
        } else if (stage === 3) {
          pwr += dpwr * cur.pSpeed;
          if (pwr > 100 || pwr < 0) dpwr *= -1;
        }

        // Spin the ball when in flight
        if (stage === 5) {
          ballRot += 15;
        }

        return { ...prev, ballX, ballY, pwr, dx, dy, dpwr, ballRot };
      });

      loopRef.current = requestAnimationFrame(loop);
    };

    loopRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(loopRef.current);
  }, []);

  // Controls
  const handleAction = useCallback(() => {
    if (!stateRef.current.active) return;

    if (configRef.current.mode === GameMode.Shooter) {
      setSt(prev => {
        if (prev.stage === 1) return { ...prev, stage: 2 };
        if (prev.stage === 2) return { ...prev, stage: 3 };
        if (prev.stage === 3) {
          setTimeout(executePhysicsShot, 0);
          return { ...prev, stage: 0 };
        }
        return prev;
      });
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        handleAction();
      }

      if (configRef.current.mode === GameMode.Keeper && (stateRef.current.stage === 4 || stateRef.current.stage === 5)) {
        if (e.code === 'ArrowLeft') dive(25);
        if (e.code === 'ArrowRight') dive(75);
        if (e.code === 'ArrowUp') dive(50);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleAction]);

  const [containerScale, setContainerScale] = useState(1);

  useEffect(() => {
    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const targetWidth = 900;
      const targetHeight = 550;
      
      const scaleW = width / targetWidth;
      const scaleH = height / targetHeight;
      const scale = Math.min(scaleW, scaleH) * 0.95; // 5% margin
      
      setContainerScale(scale);
    };

    window.addEventListener('resize', resize);
    resize();
    return () => window.removeEventListener('resize', resize);
  }, []);

  const initGame = (d: Difficulty) => {
    setConfig(prev => ({ ...prev, diff: d, score: 0, balls: 5 }));
    setSt(prev => ({ ...prev, active: true }));
    resetRound();
  };

  return (
    <div 
      className={`relative w-full h-screen flex justify-center items-center font-sans select-none overflow-hidden touch-none ${screenShake ? 'animate-bounce' : ''}`}
      onClick={handleAction}
    >
      {/* Container Principal con Escalamiento Proporcional */}
      <motion.div 
        id="game-container" 
        animate={{ 
          scale: zoom * containerScale,
          y: camY * containerScale,
          x: -focusX * containerScale // Follow ball slightly
        }}
        transition={{ type: 'spring', stiffness: 100, damping: 20 }}
        className="relative w-[900px] h-[550px] bg-grass-dark border-[8px] border-[#222] shadow-2xl rounded-sm overflow-hidden perspective-1000 shrink-0"
      >
        
        {/* Stadium Background */}
        <div className="absolute inset-0 z-0">
          {/* Pitch */}
          <div className="absolute top-0 left-[-50%] w-[200%] h-full origin-bottom rotate-x-50 scale-125"
               style={{ background: 'repeating-linear-gradient(0deg, #1b4d24, #1b4d24 40px, #14401c 40px, #14401c 80px)' }}>
            {/* Penalty Spot */}
            <div className="absolute bottom-[100px] left-1/2 -translate-x-1/2 w-6 h-6 bg-white/40 rounded-full blur-[2px]" />
          </div>
          
          {/* Atmospheric Lights / Audience */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10" />
          <div className="absolute top-0 w-full h-[150px] flex justify-between px-10 opacity-30 z-10">
             {[...Array(4)].map((_, i) => (
               <div key={i} className="w-[120px] h-full bg-white/10 blur-[40px] rotate-[-20deg]" />
             ))}
          </div>
        </div>

        {/* HUD */}
        <div className="absolute top-6 w-full flex justify-between px-8 z-50 pointer-events-none">
          <div className="glass-panel px-6 py-2 rounded flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-widest text-white/50">PUNTOS</span>
            <span className="text-2xl font-black text-gold tabular-nums">{config.score}</span>
          </div>
          <div className="glass-panel px-10 py-2 rounded flex flex-col items-center border-t-4 border-gold">
            <span className="text-[10px] uppercase tracking-widest text-gold">NIVEL</span>
            <span className="text-xl font-bold tracking-tight">{config.diff ? LEVELS[config.diff].label : '---'}</span>
          </div>
          <div className="glass-panel px-6 py-2 rounded flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-widest text-white/50">INTENTOS</span>
            <div className="flex gap-1 mt-1">
              {[...Array(5)].map((_, i) => (
                <div key={i} className={`w-3 h-3 rounded-full ${i < config.balls ? 'bg-gold glow-gold' : 'bg-white/10'}`} />
              ))}
            </div>
          </div>
        </div>

        {/* Goal */}
        <div id="goal" className="absolute top-[80px] left-1/2 -translate-x-1/2 w-[520px] h-[250px] z-20">
          {/* Net Visual */}
          <div className="absolute inset-0 border-[14px] border-t-[14px] border-x-[14px] border-b-0 border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]">
            <div className="w-full h-full opacity-10" style={{
              backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
              backgroundSize: '10px 10px'
            }} />
          </div>
        </div>

        {/* Keeper */}
        <div id="keeper" 
             className="absolute top-[200px] w-24 h-32 z-30 transition-all duration-300 ease-out"
             style={{ 
               left: `${st.keeperX}%`,
               transform: `translateX(-50%) rotate(${(st.keeperX - 50) * 1.5}deg)`
             }}>
          <div className="relative w-full h-full">
            {/* Stylized Body */}
            <div className="w-14 h-20 bg-orange-600 rounded-lg mx-auto border-4 border-orange-800 shadow-xl relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-4 bg-orange-400 opacity-30" />
            </div>
            {/* Head */}
            <div className="w-10 h-10 bg-[#f3c19d] rounded-full mx-auto -mt-4 shadow-lg border-2 border-black/10" />
            {/* Gloves */}
            <div className="absolute top-4 -left-4 w-8 h-8 bg-[#222] rounded flex items-center justify-center border-b-4 border-gold">
               <div className="w-4 h-1 bg-gold/20" />
            </div>
            <div className="absolute top-4 -right-4 w-8 h-8 bg-[#222] rounded flex items-center justify-center border-b-4 border-gold">
               <div className="w-4 h-1 bg-gold/20" />
            </div>
          </div>
        </div>

        {/* AI Hint Circle */}
        {config.mode === GameMode.Keeper && st.active && st.stage === 4 && (
          <motion.div 
            initial={{ scale: 2, opacity: 0 }}
            animate={{ scale: 1, opacity: 0.6 }}
            className="absolute rounded-full border-4 border-red-500 z-10 w-12 h-12 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${st.targetX}%`, top: `${st.targetY}%` }}
          />
        )}

        {/* Crosshair (Shooter Mode) */}
        {config.mode === GameMode.Shooter && st.stage > 0 && st.stage <= 3 && (
          <div className="absolute w-12 h-12 border-2 border-dashed border-white rounded-full z-40 -translate-x-1/2 -translate-y-1/2 shadow-[0_0_20px_white]"
               style={{ left: `${st.ballX}%`, top: `${st.ballY}%` }}>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-1 h-4 bg-gold shadow-gold" />
              <div className="w-4 h-1 bg-gold shadow-gold absolute" />
            </div>
          </div>
        )}

        {/* Ball */}
        <div id="ball" 
             className="absolute z-40 w-16 h-16 transition-all"
             style={{ 
               bottom: config.balls > 0 && st.stage !== 0 && st.stage !== 5 ? '50px' : 'auto',
               top: st.stage === 0 || st.stage === 5 ? `${st.ballY}%` : 'auto',
               left: `${st.ballX}%`,
               transform: `translateX(-50%) scale(${st.stage === 0 || st.stage === 5 ? (st.ballY < 30 ? 0.35 : 0.45) : 1})`,
               transition: st.stage === 5 ? 'all 0.4s cubic-bezier(0.165, 0.84, 0.44, 1)' : 'none'
             }}>
          {/* Real Ball Body with Hexagonal Pattern */}
          <div 
            className="w-full h-full rounded-full bg-white relative shadow-2xl border-2 border-black/10 overflow-hidden"
            style={{ transform: `rotate(${st.ballRot}deg)` }}
          >
             {/* Pentagon Center */}
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 bg-black clip-pentagon" />
             
             {/* Surrounding Hexagons (Stylized with CSS patterns) */}
             <div className="absolute inset-0 opacity-80" style={{
               background: `
                 radial-gradient(circle at 50% 50%, transparent 40%, black 41%, black 44%, transparent 45%),
                 conic-gradient(from 0deg, transparent 0 60deg, #000 60deg 61deg, transparent 61deg 120deg, #000 120deg 121deg, transparent 121deg 180deg, #000 180deg 181deg, transparent 181deg 240deg, #000 240deg 241deg, transparent 241deg 300deg, #000 300deg 301deg, transparent 301deg)
               `
             }} />

             {/* Dynamic Pentagons at edges */}
             <div className="absolute -top-1 -left-1 w-5 h-5 bg-black rotate-[15deg] opacity-90 rounded-sm" />
             <div className="absolute -bottom-2 -right-1 w-6 h-6 bg-black rotate-[45deg] opacity-90 rounded-sm" />
             <div className="absolute top-2 -right-3 w-5 h-5 bg-black rotate-[105deg] opacity-90 rounded-sm" />
             <div className="absolute bottom-4 -left-4 w-6 h-6 bg-black rotate-[-30deg] opacity-90 rounded-sm" />

             {/* Realistic Shading */}
             <div className="absolute inset-0 bg-gradient-to-tr from-black/40 via-transparent to-white/60 pointer-events-none" />
             <div className="absolute top-2 left-3 w-4 h-4 bg-white/40 rounded-full blur-[2px]" />
          </div>
          {/* Ball Shadow on Grass */}
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-10 h-3 bg-black/40 blur-[4px] rounded-full scale-150" />
        </div>

        {/* Power Bar */}
        <AnimatePresence>
          {st.stage === 3 && (
            <motion.div 
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="absolute bottom-10 left-1/2 -translate-x-1/2 w-96 z-50 flex flex-col items-center gap-3">
              
              <div className="text-white font-black italic tracking-widest text-xs uppercase opacity-80 flex items-center gap-2">
                <Zap className="w-4 h-4 text-gold animate-pulse" /> CONTROL DE POTENCIA <Zap className="w-4 h-4 text-gold animate-pulse" />
              </div>

              <div className="relative w-full h-8 bg-black/80 rounded-sm border-2 border-white/20 overflow-hidden shadow-[0_0_30px_rgba(0,0,0,0.5)]">
                {/* Background Zones */}
                <div className="absolute inset-0 flex">
                  <div className="h-full w-[30%] bg-blue-500/20 border-r border-white/10" />
                  <div className="h-full w-[35%] bg-yellow-500/20 border-r border-white/10" />
                  <div className="h-full w-[20%] bg-green-500/30 border-r border-white/10" />
                  <div className="h-full w-[15%] bg-red-500/30" />
                </div>

                {/* Sweet Spot Highlight */}
                <div className="absolute left-[72%] right-[78%] h-full bg-gold/40 z-10 animate-pulse" />
                <div className="absolute w-[4px] h-full bg-gold left-[75%] z-20 shadow-[0_0_15px_gold]" />

                {/* Moving Indicator */}
                <motion.div 
                  className={`absolute h-full z-30 shadow-[0_0_20px_rgba(255,255,255,0.8)] border-r-4 border-white`}
                  style={{ 
                    width: `${st.pwr}%`,
                    backgroundColor: st.pwr < 30 ? '#3b82f6' : st.pwr < 65 ? '#eab308' : st.pwr < 85 ? '#22c55e' : '#ef4444'
                  }} 
                />
                
                {/* Gloss effect */}
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/10 to-transparent" />
              </div>

              <div className="flex justify-between w-full px-1 text-[10px] font-bold text-white/40 uppercase">
                <span>Suave</span>
                <span className={st.pwr > 70 && st.pwr < 80 ? 'text-gold scale-125 transition-transform' : ''}>¡Precisión!</span>
                <span>Máxima</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Message Banner */}
        <AnimatePresence>
          {message.visible && (
            <motion.div 
              initial={{ scale: 0.5, opacity: 0, y: -50 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 2, opacity: 0 }}
              className="absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-8xl font-black text-shadow-strong z-[100] text-center"
              style={{ color: message.color }}>
              {message.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Overlays */}
        {/* Mobile Keeper Controls */}
        {config.mode === GameMode.Keeper && st.active && (st.stage === 4 || st.stage === 5) && (
          <div className="absolute bottom-0 w-full flex justify-between px-10 pb-10 z-[60] gap-4">
            <button 
              onPointerDown={(e) => { e.stopPropagation(); dive(25); }}
              className="flex-1 h-24 bg-white/5 active:bg-gold/20 border-2 border-white/10 rounded-xl flex items-center justify-center transition-colors"
            >
              <div className="flex flex-col items-center">
                <ArrowLeft className="text-white w-8 h-8" />
                <span className="text-[10px] font-bold text-white/40 mt-1 uppercase">Dive Left</span>
              </div>
            </button>
            <button 
              onPointerDown={(e) => { e.stopPropagation(); dive(50); }}
              className="flex-1 h-24 bg-white/5 active:bg-gold/20 border-2 border-white/10 rounded-xl flex items-center justify-center transition-colors"
            >
              <div className="flex flex-col items-center">
                <Shield className="text-white w-8 h-8" />
                <span className="text-[10px] font-bold text-white/40 mt-1 uppercase">Stay Center</span>
              </div>
            </button>
            <button 
              onPointerDown={(e) => { e.stopPropagation(); dive(75); }}
              className="flex-1 h-24 bg-white/5 active:bg-gold/20 border-2 border-white/10 rounded-xl flex items-center justify-center transition-colors"
            >
              <div className="flex flex-col items-center">
                <ArrowLeft className="text-white w-8 h-8 rotate-180" />
                <span className="text-[10px] font-bold text-white/40 mt-1 uppercase">Dive Right</span>
              </div>
            </button>
          </div>
        )}

        {/* Main Menu */}
        {!st.active && config.balls > 0 && (
          <div className="absolute inset-0 glass-panel z-[100] flex flex-col items-center justify-center p-12">
            <motion.div 
              initial={{ y: -20 }} animate={{ y: 0 }}
              className="flex flex-col items-center">
              <div className="flex items-center gap-4 mb-2">
                <Trophy className="text-gold w-12 h-12" />
                <h1 className="text-8xl font-black italic tracking-tighter text-white">PENALTY <span className="text-gold">MASTER</span></h1>
              </div>
              <p className="text-white/40 uppercase tracking-[0.4em] mb-12">IPC ESTADIO - EDICIÓN 2026</p>
            </motion.div>
            
            <div className="flex gap-6">
              <button 
                onClick={() => setConfig(prev => ({ ...prev, mode: GameMode.Shooter }))}
                className={`group relative px-12 py-6 rounded-sm font-black text-2xl transition-all ${config.mode === GameMode.Shooter ? 'bg-gold text-black scale-105' : 'bg-white/5 hover:bg-white/10'}`}>
                <div className="flex items-center gap-3">
                  <Target className="w-8 h-8" />
                <span>SER TIRADOR</span>
                </div>
                {config.mode === GameMode.Shooter && <motion.div layoutId="mode-border" className="absolute inset-0 border-4 border-gold -m-2 opacity-50" />}
              </button>
              <button 
                onClick={() => setConfig(prev => ({ ...prev, mode: GameMode.Keeper }))}
                className={`group relative px-12 py-6 rounded-sm font-black text-2xl transition-all ${config.mode === GameMode.Keeper ? 'bg-red-500 text-white scale-105' : 'bg-white/5 hover:bg-white/10'}`}>
                <div className="flex items-center gap-3">
                  <Shield className="w-8 h-8" />
                  <span>SER PORTERO</span>
                </div>
                {config.mode === GameMode.Keeper && <motion.div layoutId="mode-border" className="absolute inset-0 border-4 border-red-500 -m-2 opacity-50" />}
              </button>
            </div>
            
            {config.mode !== GameMode.None && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                className="mt-16 flex flex-col items-center">
                <h2 className="text-sm font-bold uppercase tracking-widest text-white/30 mb-6 flex items-center gap-2">
                  <Zap className="w-4 h-4" /> SELECCIONA DIFICULTAD
                </h2>
                <div className="flex gap-4">
                  {[Difficulty.Easy, Difficulty.Normal, Difficulty.Legend].map(d => (
                    <button 
                      key={d}
                      onClick={() => initGame(d)}
                      className={`px-8 py-3 rounded-full font-black tracking-widest text-sm transition-all border-2
                        ${d === Difficulty.Easy ? 'border-green-500 text-green-500 hover:bg-green-500 hover:text-white' : 
                          d === Difficulty.Normal ? 'border-gold text-gold hover:bg-gold hover:text-black' : 
                          'border-red-600 text-red-600 hover:bg-red-600 hover:text-white shadow-[0_0_30px_rgba(220,38,38,0.3)]'}`}>
                      {LEVELS[d].label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* Game Over Screen */}
        {config.balls <= 0 && (
          <div className="absolute inset-0 glass-panel z-[110] flex flex-col items-center justify-center">
             <motion.h1 
              initial={{ scale: 0.8 }} animate={{ scale: 1 }}
              className="text-8xl font-black text-gold italic mb-2">¡JUEGO TERMINADO!</motion.h1>
             <div className="flex items-center gap-8 mb-12">
                <div className="flex flex-col items-center">
                   <span className="text-xs text-white/40 uppercase tracking-widest">PUNTUACIÓN FINAL</span>
                   <span className="text-6xl font-black tabular-nums">{config.score}</span>
                </div>
             </div>
             <div className="flex gap-4">
               <button 
                onClick={() => window.location.reload()}
                className="bg-gold text-black px-12 py-4 rounded-sm font-black text-xl hover:scale-110 active:scale-95 transition-all flex items-center gap-3">
                <RotateCcw className="w-6 h-6" />
                JUGAR DE NUEVO
               </button>
               <button 
                onClick={() => setConfig(prev => ({ ...prev, balls: 5 }))}
                className="bg-white/10 hover:bg-white/20 text-white px-8 py-4 rounded-sm font-black text-xl flex items-center gap-3">
                 <ArrowLeft className="w-6 h-6" /> VOLVER
               </button>
             </div>
          </div>
        )}
      </motion.div>

      {/* Background Decor */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_-20%,_#222_0%,_black_70%)]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[300px] bg-white opacity-[0.02] blur-[150px] -rotate-12" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[400px] bg-gold/5 blur-[120px]" />
      </div>
    </div>
  );
}
