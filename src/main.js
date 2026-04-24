class Emojional {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placedEmojis = [];
        this.connections = [];
        this.isPlaying = false;
        this.currentStep = 0;
        this.gridSize = 50;
        this.tempo = 120;
        this.sequenceLength = 16;
        
        this.sounds = new Map();
        this.effects = new Map();
        this.draggedEmoji = null;
        this.dragOffset = { x: 0, y: 0 };
        
        this.init();
    }
    
    async init() {
        await Tone.start();
        this.setupCanvas();
        this.setupSounds();
        this.setupEffects();
        this.setupEventListeners();
        this.setupTransport();
        this.startRenderLoop();
    }
    
    setupCanvas() {
        const updateCanvasSize = () => {
            const rect = this.canvas.getBoundingClientRect();
            // Set internal resolution to match display size
            this.canvas.width = rect.width;
            this.canvas.height = rect.height;
            console.log(`Canvas size: ${this.canvas.width} x ${this.canvas.height}, Grid size: ${this.gridSize}`);
            
            // Make sure canvas has the proper pixel ratio
            const dpr = window.devicePixelRatio || 1;
            this.canvas.width = rect.width * dpr;
            this.canvas.height = rect.height * dpr;
            this.canvas.style.width = rect.width + 'px';
            this.canvas.style.height = rect.height + 'px';
            this.ctx.scale(dpr, dpr);
            
            // Update logical canvas dimensions for positioning
            this.canvasWidth = rect.width;
            this.canvasHeight = rect.height;
            console.log(`Logical canvas size: ${this.canvasWidth} x ${this.canvasHeight}`);
        };
        
        updateCanvasSize();
        window.addEventListener('resize', updateCanvasSize);
    }
    
    setupSounds() {
        this.sounds.set('kick', new Tone.MembraneSynth().toDestination());
        this.sounds.set('snare', new Tone.NoiseSynth({
            noise: { type: 'white', playbackRate: 3 },
            envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.2 }
        }).toDestination());
        this.sounds.set('hihat', new Tone.MetalSynth({
            frequency: 200,
            envelope: { attack: 0.001, decay: 0.1, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5
        }).toDestination());
        this.sounds.set('bass', new Tone.Synth({
            oscillator: { type: 'sawtooth' },
            envelope: { attack: 0.1, decay: 0.3, sustain: 0.5, release: 0.8 }
        }).toDestination());
        this.sounds.set('lead', new Tone.Synth({
            oscillator: { type: 'square' },
            envelope: { attack: 0.005, decay: 0.1, sustain: 0.3, release: 0.4 }
        }).toDestination());
        this.sounds.set('pad', new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: { attack: 0.8, decay: 0.2, sustain: 0.8, release: 2.0 }
        }).toDestination());
        this.sounds.set('pluck', new Tone.PluckSynth().toDestination());
        this.sounds.set('bell', new Tone.MetalSynth().toDestination());
        this.sounds.set('noise', new Tone.NoiseSynth().toDestination());
        this.sounds.set('sub', new Tone.FMSynth({
            harmonicity: 0.5,
            modulationIndex: 2
        }).toDestination());
    }
    
    setupEffects() {
        this.effects.set('reverb', new Tone.Reverb(4));
        this.effects.set('delay', new Tone.PingPongDelay('8n', 0.3));
        this.effects.set('distortion', new Tone.Distortion(0.8));
        this.effects.set('chorus', new Tone.Chorus(4, 2.5, 0.5));
        this.effects.set('lowpass', new Tone.Filter(800, 'lowpass'));
        this.effects.set('highpass', new Tone.Filter(200, 'highpass'));
        this.effects.set('bitcrusher', new Tone.BitCrusher(4));
        this.effects.set('phaser', new Tone.Phaser());
        
        this.effects.forEach(effect => effect.toDestination());
    }
    
    setupEventListeners() {
        const paletteItems = document.querySelectorAll('.emoji-item');
        paletteItems.forEach(item => {
            item.draggable = true;
            item.addEventListener('dragstart', this.handleDragStart.bind(this));
            item.addEventListener('click', this.handlePaletteClick.bind(this));
        });
        
        this.canvas.addEventListener('dragover', this.handleDragOver.bind(this));
        this.canvas.addEventListener('drop', this.handleDrop.bind(this));
        this.canvas.addEventListener('mousedown', this.handleCanvasMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.handleCanvasMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.handleCanvasMouseUp.bind(this));
        this.canvas.addEventListener('dblclick', this.handleDoubleClick.bind(this));
        
        document.getElementById('playBtn').addEventListener('click', this.play.bind(this));
        document.getElementById('stopBtn').addEventListener('click', this.stop.bind(this));
        document.getElementById('clearBtn').addEventListener('click', this.clear.bind(this));
        
        const tempoSlider = document.getElementById('tempoSlider');
        tempoSlider.addEventListener('input', this.updateTempo.bind(this));
        
        document.addEventListener('dragover', (e) => e.preventDefault());
        document.addEventListener('drop', (e) => e.preventDefault());
    }
    
    setupTransport() {
        Tone.Transport.bpm.value = this.tempo;
        
        const sequence = new Tone.Sequence((time, step) => {
            this.currentStep = step;
            this.triggerStep(step, time);
        }, Array.from({length: this.sequenceLength}, (_, i) => i), '16n');
        
        sequence.start();
    }
    
    triggerStep(step, time) {
        const activeEmojis = this.placedEmojis.filter(emoji => 
            emoji.type === 'sound' && this.shouldTriggerAtStep(emoji, step)
        );
        
        activeEmojis.forEach(emoji => {
            const connectedFilters = this.getConnectedFilters(emoji);
            let soundSource = this.sounds.get(emoji.soundType);
            
            if (connectedFilters.length > 0) {
                soundSource = this.sounds.get(emoji.soundType);
                soundSource.disconnect();
                
                let effectChain = soundSource;
                connectedFilters.forEach(filter => {
                    const effect = this.effects.get(filter.filterType);
                    effectChain = effectChain.connect(effect);
                });
                effectChain.toDestination();
            }
            
            this.playSound(emoji, time);
            emoji.isPlaying = true;
            setTimeout(() => emoji.isPlaying = false, 200);
        });
    }
    
    shouldTriggerAtStep(emoji, step) {
        const x = Math.floor(emoji.x / this.gridSize);
        return step % 4 === x % 4;
    }
    
    getConnectedFilters(soundEmoji) {
        const filters = [];
        this.placedEmojis.forEach(emoji => {
            if (emoji.type === 'filter') {
                const distance = this.getDistance(soundEmoji, emoji);
                if (distance < 100) {
                    filters.push(emoji);
                }
            }
        });
        return filters;
    }
    
    getDistance(emoji1, emoji2) {
        const dx = emoji1.x - emoji2.x;
        const dy = emoji1.y - emoji2.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    playSound(emoji, time = Tone.now()) {
        const soundType = emoji.soundType;
        const synth = this.sounds.get(soundType);
        
        switch(soundType) {
            case 'kick':
                synth.triggerAttackRelease('C1', '8n', time);
                break;
            case 'snare':
            case 'hihat':
            case 'noise':
                synth.triggerAttackRelease('8n', time);
                break;
            case 'bass':
                const bassNotes = ['C2', 'E2', 'G2', 'A2'];
                const bassNote = bassNotes[Math.floor(emoji.x / 100) % bassNotes.length];
                synth.triggerAttackRelease(bassNote, '4n', time);
                break;
            case 'lead':
                const leadNotes = ['C4', 'D4', 'E4', 'G4', 'A4'];
                const leadNote = leadNotes[Math.floor(emoji.y / 80) % leadNotes.length];
                synth.triggerAttackRelease(leadNote, '8n', time);
                break;
            case 'pad':
                synth.triggerAttackRelease('C3', '2n', time);
                break;
            case 'pluck':
                const pluckNotes = ['C5', 'E5', 'G5'];
                const pluckNote = pluckNotes[Math.floor((emoji.x + emoji.y) / 120) % pluckNotes.length];
                synth.triggerAttackRelease(pluckNote, '16n', time);
                break;
            case 'bell':
                synth.triggerAttackRelease('C6', '4n', time);
                break;
            case 'sub':
                synth.triggerAttackRelease('C1', '2n', time);
                break;
        }
    }
    
    handleDragStart(e) {
        const item = e.target;
        const data = {
            emoji: item.textContent,
            type: item.dataset.type,
            soundType: item.dataset.sound,
            filterType: item.dataset.filter,
            seqType: item.dataset.seq
        };
        
        e.dataTransfer.setData('text/plain', JSON.stringify(data));
        e.dataTransfer.effectAllowed = 'copy';
        
        item.style.opacity = '0.5';
        setTimeout(() => {
            item.style.opacity = '1';
        }, 100);
    }
    
    handlePaletteClick(e) {
        const item = e.target;
        const emojiData = {
            emoji: item.textContent,
            type: item.dataset.type,
            soundType: item.dataset.sound,
            filterType: item.dataset.filter,
            seqType: item.dataset.seq
        };
        
        if (emojiData.type === 'sound') {
            const placedEmoji = {
                ...emojiData,
                x: 100 + Math.random() * 300,
                y: 100 + Math.random() * 200,
                id: Date.now(),
                isPlaying: false
            };
            this.playSound(placedEmoji);
        }
    }
    
    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    }
    
    snapToGrid(x, y) {
        // Simple grid snapping - find the closest grid intersection
        const snappedX = Math.round(x / this.gridSize) * this.gridSize;
        const snappedY = Math.round(y / this.gridSize) * this.gridSize;
        
        // Ensure we're within bounds and on a grid point
        const finalX = Math.max(0, Math.min(snappedX, this.canvasWidth || this.canvas.width));
        const finalY = Math.max(0, Math.min(snappedY, this.canvasHeight || this.canvas.height));
        
        console.log(`Snap: raw(${x.toFixed(1)}, ${y.toFixed(1)}) -> grid(${snappedX}, ${snappedY}) -> final(${finalX}, ${finalY})`);
        
        return { x: finalX, y: finalY };
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        
        const rect = this.canvas.getBoundingClientRect();
        const rawX = e.clientX - rect.left;
        const rawY = e.clientY - rect.top;
        
        const snapped = this.snapToGrid(rawX, rawY);
        
        try {
            const dataText = e.dataTransfer.getData('text/plain');
            if (!dataText) return;
            
            const data = JSON.parse(dataText);
            const placedEmoji = {
                ...data,
                x: snapped.x,
                y: snapped.y,
                id: Date.now() + Math.random(),
                isPlaying: false
            };
            
            this.placedEmojis.push(placedEmoji);
            this.updateConnections();
            
            if (data.type === 'sound') {
                this.playSound(placedEmoji);
            }
        } catch (error) {
            console.error('Error handling drop:', error);
        }
    }
    
    handleCanvasMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const clickedEmoji = this.getEmojiAtPosition(x, y);
        if (clickedEmoji) {
            this.draggedEmoji = clickedEmoji;
            this.dragOffset = {
                x: x - clickedEmoji.x,
                y: y - clickedEmoji.y
            };
        }
    }
    
    handleCanvasMouseMove(e) {
        if (this.draggedEmoji) {
            const rect = this.canvas.getBoundingClientRect();
            const rawX = e.clientX - rect.left - this.dragOffset.x;
            const rawY = e.clientY - rect.top - this.dragOffset.y;
            
            const snapped = this.snapToGrid(rawX, rawY);
            this.draggedEmoji.x = snapped.x;
            this.draggedEmoji.y = snapped.y;
            
            this.updateConnections();
        }
    }
    
    handleCanvasMouseUp(e) {
        this.draggedEmoji = null;
    }
    
    handleDoubleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const clickedEmoji = this.getEmojiAtPosition(x, y);
        if (clickedEmoji) {
            if (clickedEmoji.type === 'sound') {
                this.playSound(clickedEmoji);
            }
            this.placedEmojis = this.placedEmojis.filter(emoji => emoji.id !== clickedEmoji.id);
            this.updateConnections();
        }
    }
    
    getEmojiAtPosition(x, y) {
        for (let i = this.placedEmojis.length - 1; i >= 0; i--) {
            const emoji = this.placedEmojis[i];
            const distance = Math.sqrt((x - emoji.x) ** 2 + (y - emoji.y) ** 2);
            if (distance < 25) {
                return emoji;
            }
        }
        return null;
    }
    
    updateConnections() {
        this.connections = [];
        
        this.placedEmojis.forEach(soundEmoji => {
            if (soundEmoji.type === 'sound') {
                this.placedEmojis.forEach(filterEmoji => {
                    if (filterEmoji.type === 'filter') {
                        const distance = this.getDistance(soundEmoji, filterEmoji);
                        if (distance < 100) {
                            this.connections.push({
                                from: soundEmoji,
                                to: filterEmoji,
                                strength: Math.max(0, 1 - distance / 100)
                            });
                        }
                    }
                });
            }
        });
    }
    
    play() {
        if (Tone.Transport.state !== 'started') {
            Tone.Transport.start();
            this.isPlaying = true;
            document.getElementById('playBtn').classList.add('active');
        }
    }
    
    stop() {
        Tone.Transport.stop();
        this.isPlaying = false;
        this.currentStep = 0;
        document.getElementById('playBtn').classList.remove('active');
    }
    
    clear() {
        this.placedEmojis = [];
        this.connections = [];
        this.stop();
    }
    
    updateTempo(e) {
        this.tempo = parseInt(e.target.value);
        Tone.Transport.bpm.value = this.tempo;
        document.getElementById('tempoValue').textContent = this.tempo;
    }
    
    startRenderLoop() {
        const render = () => {
            this.render();
            requestAnimationFrame(render);
        };
        render();
    }
    
    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.renderGrid();
        this.renderConnections();
        this.renderEmojis();
        this.renderSequenceIndicator();
    }
    
    renderGrid() {
        const width = this.canvasWidth || this.canvas.width;
        const height = this.canvasHeight || this.canvas.height;
        
        // Draw grid lines - make them more visible for debugging
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        
        for (let x = 0; x <= width; x += this.gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, height);
            this.ctx.stroke();
        }
        
        for (let y = 0; y <= height; y += this.gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(width, y);
            this.ctx.stroke();
        }
        
        // Draw larger, more visible dots at intersections
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let x = 0; x <= width; x += this.gridSize) {
            for (let y = 0; y <= height; y += this.gridSize) {
                this.ctx.beginPath();
                this.ctx.arc(x, y, 3, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }
    }
    
    renderConnections() {
        this.connections.forEach(connection => {
            const alpha = connection.strength * 0.6;
            this.ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            this.ctx.lineWidth = 2 + connection.strength * 3;
            
            this.ctx.beginPath();
            this.ctx.moveTo(connection.from.x, connection.from.y);
            this.ctx.lineTo(connection.to.x, connection.to.y);
            this.ctx.stroke();
            
            this.ctx.strokeStyle = `rgba(100, 200, 255, ${alpha * 0.5})`;
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        });
    }
    
    renderEmojis() {
        this.placedEmojis.forEach(emoji => {
            // Debug: Draw a small cross at the exact position
            this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.7)';
            this.ctx.lineWidth = 1;
            this.ctx.beginPath();
            this.ctx.moveTo(emoji.x - 5, emoji.y);
            this.ctx.lineTo(emoji.x + 5, emoji.y);
            this.ctx.moveTo(emoji.x, emoji.y - 5);
            this.ctx.lineTo(emoji.x, emoji.y + 5);
            this.ctx.stroke();
            
            // Draw the emoji
            this.ctx.font = '32px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            if (emoji.isPlaying) {
                this.ctx.filter = 'brightness(150%) drop-shadow(0 0 10px rgba(255, 255, 255, 0.8))';
                const scale = 1.2;
                this.ctx.save();
                this.ctx.translate(emoji.x, emoji.y);
                this.ctx.scale(scale, scale);
                this.ctx.fillText(emoji.emoji, 0, 0);
                this.ctx.restore();
                this.ctx.filter = 'none';
            } else {
                this.ctx.filter = 'drop-shadow(2px 2px 4px rgba(0, 0, 0, 0.3))';
                this.ctx.fillText(emoji.emoji, emoji.x, emoji.y);
                this.ctx.filter = 'none';
            }
            
            if (emoji.type === 'sound') {
                const step = Math.floor(emoji.x / this.gridSize) % 4;
                if (this.currentStep % 4 === step && this.isPlaying) {
                    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                    this.ctx.lineWidth = 2;
                    this.ctx.beginPath();
                    this.ctx.arc(emoji.x, emoji.y, 25, 0, Math.PI * 2);
                    this.ctx.stroke();
                }
            }
        });
    }
    
    renderSequenceIndicator() {
        if (this.isPlaying) {
            const stepWidth = this.canvas.width / this.sequenceLength;
            const x = (this.currentStep % this.sequenceLength) * stepWidth;
            
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            this.ctx.fillRect(x, 0, stepWidth, this.canvas.height);
            
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new Emojional();
});