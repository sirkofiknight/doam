/**
 * DoAm - Daily Action Manager
 * Core Logic - Vanilla JavaScript
 */

// --- State Management ---
let tasks = JSON.parse(localStorage.getItem('doam_tasks')) || [];
let settings = JSON.parse(localStorage.getItem('doam_settings')) || {
    voice: false,
    whatsapp: false,
    phone: '',
    privacy: false
};

// --- DOM Elements ---
const tabs = {
    today: document.getElementById('tab-today'),
    plan: document.getElementById('tab-plan'),
    settings: document.getElementById('tab-settings')
};

const views = {
    today: document.getElementById('view-today'),
    plan: document.getElementById('view-plan'),
    settings: document.getElementById('view-settings')
};

const taskList = document.getElementById('task-list');
const planForm = document.getElementById('plan-form');
const voiceToggle = document.getElementById('setting-voice');
const whatsappToggle = document.getElementById('setting-whatsapp');
const phoneInput = document.getElementById('setting-phone');

// --- Initialization ---
function init() {
    renderTasks();
    setupEventListeners();
    initSettings();
    
    // Core Engines
    startTimeEngine();
    startHapticFocus();
    startGeofencing();
    checkEveningRitual();
    
    // Set Initial Theme
    switchTab('today');
    
    const options = { month: 'long', day: 'numeric', year: 'numeric' };
    document.getElementById('header-date').textContent = new Date().toLocaleDateString('en-US', options).toUpperCase();
    
    checkMorningSummary();
}

/// --- Tab Navigation ---
function switchTab(target) {
    const themeConfigs = {
        today: { primary: '#6750A4', surface: '#F3F0F5' },
        plan: { primary: '#FF2D55', surface: '#FFF0F2' },
        settings: { primary: '#006874', surface: '#E0F2F4' }
    };
    
    const config = themeConfigs[target];
    document.documentElement.style.setProperty('--m3-primary', config.primary);
    document.documentElement.style.setProperty('--accent-color', config.primary);
    document.documentElement.style.setProperty('--surface', config.surface);

    // Update Views
    Object.keys(views).forEach(key => {
        const isTarget = key === target;
        views[key].classList.toggle('hidden', !isTarget);
        
        // M3 Pill Logic
        if (isTarget) {
            tabs[key].classList.add('tab-active');
        } else {
            tabs[key].classList.remove('tab-active');
        }
    });

    // Update Header Text
    const titleMap = { today: 'Today', plan: 'Plan Action', settings: 'Preferences' };
    document.getElementById('view-title').textContent = titleMap[target];

    // FAB Visibility
    const fab = document.getElementById('fab-add');
    if (target === 'today') {
        fab.classList.remove('hidden');
    } else {
        fab.classList.add('hidden');
    }

    // Scroll Fix
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- Header Scroll Logic ---
window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    const header = document.getElementById('main-header');
    if (!header) return;
    
    if (scrollY > 20) {
        header.classList.remove('pt-12', 'pb-4');
        header.classList.add('pt-8', 'pb-3', 'shadow-sm', 'border-b', 'border-neutral-100');
    } else {
        header.classList.add('pt-12', 'pb-4');
        header.classList.remove('pt-8', 'pb-3', 'shadow-sm', 'border-b', 'border-neutral-100');
    }
});

let isUnlocked = false;

// --- Task Management ---
function addTask(title, time, priority, subtasksText = '', location = '', isPrivate = false) {
    const subtasks = subtasksText.split('\n')
                                 .filter(s => s.trim() !== '')
                                 .map(s => ({ title: s.trim(), done: false }));
    const task = {
        id: Date.now().toString(),
        title,
        time,
        priority,
        status: 'Pending',
        isPrivate,
        date: new Date().toISOString().split('T')[0],
        lastReminder: 0,
        subtasks,
        location: location ? JSON.parse(location) : null
    };
    
    tasks.push(task);
    saveTasks();
    renderTasks();
    
    if (typeof syncToCloud === 'function') syncToCloud(task);
}

function saveTasks() {
    localStorage.setItem('doam_tasks', JSON.stringify(tasks));
}

function renderTasks() {
    taskList.innerHTML = '';
    
    const today = new Date().toISOString().split('T')[0];
    const todaysTasks = tasks.filter(t => t.date === today && t.status !== 'Done')
                             .sort((a, b) => a.time.localeCompare(b.time));
    
    if (todaysTasks.length === 0) {
        taskList.innerHTML = `
            <div class="bg-white rounded-[20px] p-12 text-center shadow-sm border border-black/5 animate-in fade-in zoom-in-95 duration-500">
                <div class="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg class="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                </div>
                <h3 class="text-lg font-bold">All caught up!</h3>
                <p class="text-sm text-neutral-400 font-medium">Enjoy your day or plan some actions.</p>
            </div>
        `;
        return;
    }
    
    todaysTasks.forEach((task, index) => {
        const now = new Date();
        const currentTimeString = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        const isOverdue = task.status === 'Pending' && currentTimeString > task.time;
        const isFocusing = task.status === 'Doing';
        const isHidden = task.isPrivate && settings.privacy && !isUnlocked;

        const div = document.createElement('div');
        div.className = `m3-card relative overflow-hidden \
            ${isOverdue ? 'border-2 border-red-500 bg-red-50/10' : ''} \
            ${isFocusing ? 'ring-4 ring-indigo-500/20' : ''}`;
        div.style.animationDelay = `${index * 0.05}s`;
        
        const priorityColors = {
            High: 'bg-red-600 text-white',
            Medium: 'bg-orange-500 text-white',
            Low: 'bg-green-600 text-white'
        };

        let contentHtml = `
            <div class="flex justify-between items-start mb-6">
                <div class="space-y-1">
                    <h3 class="text-2xl font-black text-neutral-900 leading-tight">${task.title}</h3>
                    <div class="flex items-center space-x-3 text-neutral-500">
                        <span class="text-[14px] font-black tracking-tight">${task.time}</span>
                        ${task.location ? `<span class="bg-blue-600 text-white text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest">Active Zone</span>` : ''}
                    </div>
                </div>
                <span class="text-[10px] font-black uppercase tracking-[0.1em] px-4 py-1.5 rounded-full shadow-sm ${priorityColors[task.priority] || 'bg-neutral-200'}">
                    ${task.priority}
                </span>
            </div>
        `;

        if (isHidden) {
            div.innerHTML = `
                <div class="flex flex-col items-center justify-center space-y-4 py-10 opacity-40">
                    <svg class="w-12 h-12" fill="currentColor" viewBox="0 0 24 24"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
                    <button onclick="unlockPrivacy()" class="text-[11px] font-black bg-neutral-900 text-white px-6 py-2.5 rounded-full uppercase tracking-widest">Unlock Commitment</button>
                </div>
            `;
        } else {
            let subtasksHtml = '';
            if (task.subtasks && task.subtasks.length > 0) {
                subtasksHtml = `
                    <div class="mt-6 space-y-4">
                        ${task.subtasks.map((s, si) => `
                            <div class="flex items-center space-x-4 group" onclick="event.stopPropagation(); toggleSubtask('${task.id}', ${si})">
                                <div class="w-6 h-6 rounded-lg border-2 border-neutral-300 flex items-center justify-center transition-all ${s.done ? 'bg-indigo-600 border-indigo-600' : 'bg-white'}">
                                    ${s.done ? '<svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M5 13l4 4L19 7"></path></svg>' : ''}
                                </div>
                                <span class="text-[15px] font-bold ${s.done ? 'line-through text-neutral-300' : 'text-neutral-700'}">${s.title}</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            div.innerHTML = contentHtml + subtasksHtml + `
                <div class="flex items-center gap-3 mt-8">
                    <button onclick="updateStatus('${task.id}', 'Doing')" class="flex-1 py-4 px-6 rounded-[16px] text-[12px] font-black uppercase tracking-widest transition-all ${task.status === 'Doing' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-900'}">
                        ${task.status === 'Doing' ? 'In Progress' : 'Start Action'}
                    </button>
                    <button onclick="updateStatus('${task.id}', 'Done')" class="flex-1 py-4 px-6 rounded-[16px] text-[12px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-900 active:bg-emerald-600 active:text-white transition-all">
                        Resolved
                    </button>
                </div>
            `;
        }
        taskList.appendChild(div);
    });
}

window.unlockPrivacy = async function() {
    if (window.isSecureContext && window.PublicKeyCredential) {
        // Mocking a biometric prompt for UX - real WebAuthn needs a lot of setup
        // But we can use the credential prompt if available or just a confirmation for now
        // To keep it simple and effective:
        try {
            const result = await confirm("Confirm Identity to Unlock Actions?");
            if (result) {
                isUnlocked = true;
                renderTasks();
                // Auto-lock again after 1 minute
                setTimeout(() => { isUnlocked = false; renderTasks(); }, 60000);
            }
        } catch (e) {}
    } else {
        isUnlocked = true;
        renderTasks();
    }
};

window.toggleSubtask = function(taskId, subIndex) {
    const task = tasks.find(t => t.id === taskId);
    if (task && task.subtasks[subIndex]) {
        task.subtasks[subIndex].done = !task.subtasks[subIndex].done;
        saveTasks();
        renderTasks();
    }
};

window.updateStatus = function(id, status) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.status = status;
        saveTasks();
        renderTasks();
        syncToCloud(task);
        
        if (status === 'Done') {
            // No action needed as renderTasks filters them out
        }
    }
};

// --- Settings ---
function initSettings() {
    voiceToggle.checked = settings.voice;
    whatsappToggle.checked = settings.whatsapp;
    phoneInput.value = settings.phone;
    if (document.getElementById('setting-privacy')) {
        document.getElementById('setting-privacy').checked = settings.privacy;
    }
}

function saveSettings() {
    settings.voice = voiceToggle.checked;
    settings.whatsapp = whatsappToggle.checked;
    settings.phone = phoneInput.value;
    if (document.getElementById('setting-privacy')) {
        settings.privacy = document.getElementById('setting-privacy').checked;
    }
    localStorage.setItem('doam_settings', JSON.stringify(settings));
    renderTasks(); // Refresh to apply/remove blurs
}

// --- Time Engine & Reminders ---
function startTimeEngine() {
    setInterval(() => {
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        tasks.forEach(task => {
            if (task.status === 'Done') return;
            
            // Trigger at exact time
            if (task.time === currentTime && !task.lastTriggeredAtTime) {
                triggerReminder(task);
                task.lastTriggeredAtTime = currentTime;
                saveTasks();
            }
            
            // Persistent Reminders
            const lastRem = task.lastReminder || 0;
            const diff = (Date.now() - lastRem) / 60000; // minutes
            
            if (task.status === 'Pending' && diff >= 5) {
                // If it's past the task time
                if (currentTime > task.time) {
                    triggerReminder(task);
                }
            } else if (task.status === 'Doing' && diff >= 10) {
                triggerReminder(task);
            }
        });
    }, 60000); // Check every minute
}

function triggerReminder(task) {
    console.log("Reminder triggered for:", task.title);
    
    // 1. Notification
    if (Notification.permission === "granted") {
        new Notification("It's time!", {
            body: task.title,
            vibrate: [200, 100, 200]
        });
    }

    // 2. Voice
    if (settings.voice) {
        const speech = new SpeechSynthesisUtterance(`It is time to ${task.title}`);
        window.speechSynthesis.speak(speech);
    }
    
    // 3. WhatsApp (Ghana Friendly)
    if (settings.whatsapp && settings.phone) {
        const msg = encodeURIComponent(`Reminder: It's time to ${task.title}`);
        // We can't automatically open WhatsApp without user interaction, 
        // but we can provide a persistent button or a prompt if the app is focused.
        // For Ghana-friendly optimization, we might just log it or show a specific UI element.
        console.log(`WhatsApp to ${settings.phone}: ${msg}`);
    }

    task.lastReminder = Date.now();
    saveTasks();
}

function checkMorningSummary() {
    const now = new Date();
    if (now.getHours() === 6 && now.getMinutes() === 0) {
        const today = new Date().toISOString().split('T')[0];
        const count = tasks.filter(t => t.date === today).length;
        
        if (Notification.permission === "granted") {
            new Notification("Good morning", {
                body: `You have ${count} tasks today.`
            });
        }
        
        if (settings.voice) {
            const speech = new SpeechSynthesisUtterance(`Good morning. You have ${count} tasks today.`);
            window.speechSynthesis.speak(speech);
        }
    }
}

// --- Advanced Feature Engines ---

// 1. Haptic Focus Pacing
let hapticInterval = null;
function startHapticFocus() {
    if (hapticInterval) clearInterval(hapticInterval);
    hapticInterval = setInterval(() => {
        const acting = tasks.find(t => t.status === 'Doing');
        if (acting && navigator.vibrate) {
            console.log("Haptic Pulse: Stay Focused!");
            navigator.vibrate([100, 50, 100]);
        }
    }, 600000); // Pulse every 10 minutes
}

// 2. Geofencing
function startGeofencing() {
    if ("geolocation" in navigator) {
        navigator.geolocation.watchPosition((pos) => {
            const { latitude, longitude } = pos.coords;
            tasks.forEach(task => {
                if (task.location && task.status === 'Pending') {
                    const dist = calculateDistance(latitude, longitude, task.location.lat, task.location.lng);
                    if (dist < 0.2) { // 200 meters
                        triggerLocationReminder(task);
                    }
                }
            });
        }, null, { enableHighAccuracy: true });
    }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
              Math.sin(dLon/2) * Math.sin(dLon/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function triggerLocationReminder(task) {
    if (task.lastLocReminder && (Date.now() - task.lastLocReminder < 3600000)) return;
    if (Notification.permission === "granted") {
        new Notification("Location Alert", { body: `You are near: ${task.title}` });
    }
    task.lastLocReminder = Date.now();
    saveTasks();
}

// 3. Evening Review Ritual
function checkEveningRitual() {
    setInterval(() => {
        const now = new Date();
        if (now.getHours() === 21 && now.getMinutes() === 0) {
            showEveningRitual();
        }
    }, 60000);
}

function showEveningRitual() {
    const ritualView = document.getElementById('evening-ritual-view');
    const doneCount = tasks.filter(t => t.status === 'Done' && t.date === new Date().toISOString().split('T')[0]).length;
    const unfinished = tasks.filter(t => t.status !== 'Done' && t.date === new Date().toISOString().split('T')[0]);
    
    document.getElementById('stats-done').textContent = doneCount;
    document.getElementById('stats-streak').textContent = calculateStreak();
    
    const list = document.getElementById('ritual-unfinished-list');
    list.innerHTML = unfinished.map(t => `
        <div class="bg-white/10 p-4 rounded-2xl flex justify-between items-center">
            <span>${t.title}</span>
            <span class="text-[10px] opacity-40 uppercase">Push to tomorrow</span>
        </div>
    `).join('');
    
    ritualView.classList.remove('hidden');
    setTimeout(() => ritualView.classList.add('active'), 10);
}

function calculateStreak() {
    // Simple mock streak for now
    return Math.floor(tasks.filter(t => t.status === 'Done').length / 2) + 1;
}

// --- Sync Logic ---
async function syncToCloud(task) {
    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('tasks')
                .upsert(task, { onConflict: 'id' });
            
            if (error) throw error;
            console.log("Synced to Supabase:", task.title);
        } catch (err) {
            console.error("Sync error:", err.message);
        }
    }
}

// --- Event Listeners ---
function setupEventListeners() {
    tabs.today.onclick = () => switchTab('today');
    tabs.plan.onclick = () => switchTab('plan');
    tabs.settings.onclick = () => switchTab('settings');
    
    planForm.onsubmit = (e) => {
        e.preventDefault();
        const title = document.getElementById('task-title').value;
        const time = document.getElementById('task-time').value;
        const priority = document.getElementById('task-priority').value;
        const subtasks = document.getElementById('task-subtasks').value;
        const location = document.getElementById('task-location').value;
    if (document.getElementById('task-private')) {
        const isPrivate = document.getElementById('task-private').checked;
        if (title && time) {
            addTask(title, time, priority, subtasks, location, isPrivate);
            planForm.reset();
            document.getElementById('task-location').value = '';
            document.getElementById('btn-location').textContent = 'Pin Location';
            switchTab('today');
        }
    } else {
        if (title && time) {
            addTask(title, time, priority, subtasks, location, false);
            planForm.reset();
            document.getElementById('task-location').value = '';
            document.getElementById('btn-location').textContent = 'Pin Location';
            switchTab('today');
        }
    }
    };

    if (document.getElementById('setting-privacy')) {
        document.getElementById('setting-privacy').onchange = saveSettings;
    }

    document.getElementById('btn-location').onclick = () => {
        if ("geolocation" in navigator) {
            document.getElementById('btn-location').textContent = 'Pinning...';
            navigator.geolocation.getCurrentPosition((pos) => {
                const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                document.getElementById('task-location').value = JSON.stringify(loc);
                document.getElementById('btn-location').textContent = 'Location Pinned ✓';
            }, (err) => {
                document.getElementById('btn-location').textContent = 'Failed to Pin';
                console.error(err);
            });
        }
    };

    document.getElementById('close-ritual').onclick = () => {
        const ritualView = document.getElementById('evening-ritual-view');
        ritualView.classList.remove('active');
        setTimeout(() => ritualView.classList.add('hidden'), 600);
        
        // Push unfinished to tomorrow (simplified: just keep them)
        const todayStr = new Date().toISOString().split('T')[0];
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = tomorrow.toISOString().split('T')[0];
        
        tasks.forEach(t => {
            if (t.date === todayStr && t.status !== 'Done') {
                t.date = tomorrowStr;
            }
        });
        saveTasks();
        renderTasks();
    };
    
    voiceToggle.onchange = saveSettings;
    whatsappToggle.onchange = saveSettings;
    phoneInput.onblur = saveSettings;
    
    document.getElementById('test-notification').onclick = () => {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                new Notification("Test Notification", { body: "It works!" });
            }
        });
    };
}

init();
