import { uploadHlsVideo, fetchAppConfig, BrowserEncodingError } from './js/hlsUpload.js?v=20261111a';

// Constants
import { BASE_URL } from './js/config.js?v=20261111a';
export { BASE_URL };

// Make BASE_URL available globally for non-module scripts
window.BASE_URL = BASE_URL;

// Initialize current user state
let currentUser = {
    id: null,
    name: 'Guest User',
    username: null,
    email: null,
    avatar: null,
    isLoggedIn: false
};

// Make current user available globally
window.currentUser = currentUser;

// Make essential functions available globally immediately
window.initializeAuth = initializeAuth;
window.initAuthButtons = initAuthButtons;
window.initUploadModal = initUploadModal;
window.updateLoginStatus = updateLoginStatus;
window.showMessage = showMessage;
window.login = function() {
    console.log('Login function called - opening login modal');
    showLoginModal();
};
window.register = function() {
    console.log('Register function called - opening register modal');
    showRegisterModal();
};
window.logout = function() {
    console.log('Logout function called');
    logoutUser();
};

// Auth-related functions
async function initializeAuth() {
    try {
        console.log('App: initializeAuth called');
        // Initialize the auth module
        if (window.replayHub && window.replayHub.auth) {
            // Check if auth module already determined the authentication state
            if (window.replayHub.authState) {
                console.log('App: Using cached auth state:', window.replayHub.authState);
                updateLoginStatus(window.replayHub.authState.isAuthenticated);
                return window.replayHub.authState.isAuthenticated;
            } else {
                console.log('App: No cached auth state, calling initAuth');
                // Call initAuth if not already done
                const isAuthenticated = await window.replayHub.auth.initAuth();
                console.log('App: initAuth result:', isAuthenticated);
                updateLoginStatus(isAuthenticated);
                return isAuthenticated;
            }
        } else {
            console.warn('Auth module not loaded yet, will retry...');
            // Retry after a short delay
            setTimeout(initializeAuth, 100);
            return false;
        }
    } catch (error) {
        console.error('Failed to initialize authentication:', error);
        updateLoginStatus(false);
        return false;
    }
}

// Login function for UI
async function loginUser(username, password) {
    try {
        if (!window.replayHub || !window.replayHub.auth) {
            throw new Error('Authentication module not loaded');
        }
        
        const result = await window.replayHub.auth.login(username, password);
        
        if (result.success) {
            updateLoginStatus(true);
            // Close login modal if it exists
            const loginModal = document.getElementById('loginModal');
            if (loginModal) {
                loginModal.style.display = 'none';
            }
            
            // Show success message
            showMessage('Login successful!', 'success');
            
            return result;
        } else {
            showMessage(result.error || 'Login failed', 'error');
            return result;
        }
    } catch (error) {
        console.error('Login error:', error);
        showMessage('Login failed due to network error', 'error');
        return { success: false, error: error.message };
    }
}

// Register function for UI
async function registerUser(userData) {
    try {
        if (!window.replayHub || !window.replayHub.auth) {
            throw new Error('Authentication module not loaded');
        }
        
        const result = await window.replayHub.auth.register(userData);
        
        if (result.success) {
            updateLoginStatus(true);
            // Close register modal if it exists
            const registerModal = document.getElementById('registerModal');
            if (registerModal) {
                registerModal.style.display = 'none';
            }
            
            // Show success message
            showMessage('Registration successful! Welcome to Replay Hub!', 'success');
            
            return result;
        } else {
            // Show specific error message to help user
            let errorMessage = result.error || 'Registration failed';
            if (errorMessage.toLowerCase().includes('email')) {
                errorMessage = 'Please enter a valid email address';
            } else if (errorMessage.toLowerCase().includes('username')) {
                errorMessage = 'Username is already taken or invalid';
            } else if (errorMessage.toLowerCase().includes('password')) {
                errorMessage = 'Password must be at least 8 characters long';
            }
            
            showMessage(errorMessage, 'error');
            return result;
        }
    } catch (error) {
        console.error('Registration error:', error);
        showMessage('Registration failed due to network error', 'error');
        return { success: false, error: error.message };
    }
}

// Logout function for UI
async function logoutUser() {
    try {
        if (window.replayHub && window.replayHub.auth) {
            await window.replayHub.auth.logout();
        }
        updateLoginStatus(false);
        showMessage('Logged out successfully', 'info');
    } catch (error) {
        console.error('Logout error:', error);
        // Still update UI even if server logout fails
        updateLoginStatus(false);
    }
}

// Use the global functions for UI event handlers
function login() {
    window.login();
}

function register() {
    window.register();
}

function logout() {
    window.logout();
}

const avatarSources = new WeakMap();

async function renderAvatar(container, src, name, large = false) {
    if (src && avatarSources.get(container) === src) return;
    avatarSources.set(container, src);
    if (src) {
        const pending = window.replayHub.images.spinner();
        container.replaceChildren(pending);
        const image = await window.replayHub.images.load([src]);
        if (pending.parentNode !== container) return;
        if (image) {
            container.replaceChildren(image);
            return;
        }
        avatarSources.delete(container);
    }
    if (large) {
        container.textContent = (name || '?').charAt(0).toUpperCase();
    } else {
        const icon = document.createElement('i');
        icon.className = 'fas fa-user';
        container.replaceChildren(icon);
    }
}

function updateLoginStatus(isLoggedIn) {
    console.log('updateLoginStatus called with:', isLoggedIn);
    const loginButton = document.getElementById('login-button');
    const registerButton = document.getElementById('register-button');
    const uploadButton = document.getElementById('upload-button');
    
    // Update current user information
    if (isLoggedIn && window.replayHub && window.replayHub.auth) {
        const user = window.replayHub.auth.getCurrentUser();
        if (user) {
            currentUser.id = user.id;
            currentUser.name = user.display_name || user.username;
            currentUser.username = user.username;
            currentUser.email = user.email;
            currentUser.avatar = user.profile_picture;
            currentUser.isLoggedIn = true;
            console.log('User logged in:', currentUser.name);
        }
    } else {
        currentUser.id = 'guest-user';
        currentUser.name = 'Guest User';
        currentUser.username = null;
        currentUser.email = null;
        currentUser.avatar = null;
        currentUser.isLoggedIn = false;
        console.log('User logged out or not authenticated');
    }
    
    // Update UI with login status
    if (loginButton) {
        if (isLoggedIn) {
            // Create profile button if it doesn't exist
            let profileButton = document.getElementById('profile-button');
            if (!profileButton) {
                const userActions = document.querySelector('.user-actions');
                if (userActions) {
                    profileButton = document.createElement('div');
                    profileButton.id = 'profile-button';
                    profileButton.className = 'profile-button';
                    
                    // Create dropdown menu
                    const dropdown = document.createElement('div');
                    dropdown.className = 'profile-dropdown';
                    
                    // Add profile avatar and name
                    const avatar = document.createElement('div');
                    avatar.className = 'avatar';
                    renderAvatar(avatar, currentUser.avatar, currentUser.name);
                    
                    const username = document.createElement('span');
                    username.className = 'username';
                    username.textContent = currentUser.name;
                    
                    // Add dropdown toggle
                    const dropdownToggle = document.createElement('div');
                    dropdownToggle.className = 'dropdown-toggle';
                    dropdownToggle.appendChild(avatar);
                    dropdownToggle.appendChild(username);
                    
                    // Add dropdown menu
                    const dropdownMenu = document.createElement('div');
                    dropdownMenu.className = 'dropdown-menu';
                    
                    // Add profile option
                    const profileOption = document.createElement('a');
                    profileOption.href = '#';
                    profileOption.className = 'dropdown-item';
                    profileOption.innerHTML = '<i class="fas fa-user"></i> Profile';
                    profileOption.onclick = (e) => {
                        e.preventDefault();
                        showProfileModal();
                    };
                    
                    // Add logout option
                    const logoutOption = document.createElement('a');
                    logoutOption.href = '#';
                    logoutOption.className = 'dropdown-item';
                    logoutOption.innerHTML = '<i class="fas fa-sign-out-alt"></i> Logout';
                    logoutOption.onclick = logout;
                    
                    // Assemble dropdown menu
                    dropdownMenu.appendChild(profileOption);
                    dropdownMenu.appendChild(document.createElement('hr'));
                    dropdownMenu.appendChild(logoutOption);
                    
                    // Assemble dropdown
                    dropdown.appendChild(dropdownToggle);
                    dropdown.appendChild(dropdownMenu);
                    profileButton.appendChild(dropdown);
                    
                    // Add click handler to toggle dropdown
                    dropdownToggle.addEventListener('click', (e) => {
                        e.preventDefault();
                        dropdownMenu.classList.toggle('show');
                    });
                    
                    // Close dropdown when clicking outside
                    document.addEventListener('click', (e) => {
                        if (!profileButton.contains(e.target)) {
                            dropdownMenu.classList.remove('show');
                        }
                    });
                    
                    // Add to user actions
                    userActions.appendChild(profileButton);
                }
            } else {
                // Update existing profile button
                const avatar = profileButton.querySelector('.avatar');
                const username = profileButton.querySelector('.username');
                
                if (avatar) {
                    renderAvatar(avatar, currentUser.avatar, currentUser.name);
                }
                
                if (username) {
                    username.textContent = currentUser.name;
                }
            }
            
            // Hide login/register buttons
            if (loginButton) {
                loginButton.style.display = 'none';
            }
            if (registerButton) {
                registerButton.style.display = 'none';
            }
            
            // Show profile button
            if (profileButton) {
                profileButton.style.display = 'block';
            }
        } else {
            // Show login/register buttons
            if (loginButton) {
                loginButton.style.display = 'block';
            }
            if (registerButton) {
                registerButton.style.display = 'block';
            }
            
            // Hide and remove profile button
            const profileButton = document.getElementById('profile-button');
            if (profileButton) {
                profileButton.remove();
            }
        }
    }
    
    // Enable/disable upload button based on authentication
    if (uploadButton) {
        if (isLoggedIn) {
            uploadButton.disabled = false;
            uploadButton.title = 'Upload a video';
        } else {
            uploadButton.disabled = true; // Require authentication for uploads
            uploadButton.title = 'Please login to upload videos';
        }
    }
}

// Message display function
function showMessage(message, type = 'info') {
    // Create or update message element
    let messageEl = document.getElementById('auth-message');
    if (!messageEl) {
        messageEl = document.createElement('div');
        messageEl.id = 'auth-message';
        messageEl.className = 'auth-message';
        document.body.appendChild(messageEl);
    }
    
    messageEl.textContent = message;
    messageEl.className = `auth-message ${type}`;
    messageEl.style.display = 'block';
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        messageEl.style.display = 'none';
    }, 5000);
}

// Modal functions
function showLoginModal() {
    let modal = document.getElementById('loginModal');
    if (!modal) {
        modal = createLoginModal();
        document.body.appendChild(modal);
    }
    modal.style.display = 'block';
}

function showRegisterModal() {
    let modal = document.getElementById('registerModal');
    if (!modal) {
        modal = createRegisterModal();
        document.body.appendChild(modal);
    }
    modal.style.display = 'block';
}

function showProfileModal() {
    let modal = document.getElementById('profileModal');
    if (!modal) {
        modal = createProfileModal();
        document.body.appendChild(modal);
    }
    
    // Populate form with current user data
    const user = window.replayHub.auth.getCurrentUser();
    if (user) {
        document.getElementById('profile-first-name').value = user.first_name || '';
        document.getElementById('profile-last-name').value = user.last_name || '';
        document.getElementById('profile-bio').value = user.bio || '';
        
        const avatarPreview = document.getElementById('profile-avatar-preview');
        renderAvatar(avatarPreview, user.profile_picture, user.display_name || user.username, true);
    }
    
    modal.style.display = 'block';
}

function createLoginModal() {
    const modal = document.createElement('div');
    modal.id = 'loginModal';
    modal.className = 'auth-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Login to Replay Hub</h2>
                <span class="close" onclick="document.getElementById('loginModal').style.display='none'">&times;</span>
            </div>
            <form id="loginForm" onsubmit="handleLogin(event)">
                <div class="form-group">
                    <label for="login-username">Username or Email:</label>
                    <input type="text" id="login-username" name="username" required>
                </div>
                <div class="form-group">
                    <label for="login-password">Password:</label>
                    <input type="password" id="login-password" name="password" required>
                </div>
                <div class="form-actions">
                    <button type="submit">Login</button>
                    <button type="button" onclick="showRegisterModal(); document.getElementById('loginModal').style.display='none'">Need an account? Register</button>
                </div>
            </form>
        </div>
    `;
    return modal;
}

function createRegisterModal() {
    const modal = document.createElement('div');
    modal.id = 'registerModal';
    modal.className = 'auth-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Join Replay Hub</h2>
                <span class="close" onclick="document.getElementById('registerModal').style.display='none'">&times;</span>
            </div>
            <form id="registerForm" onsubmit="handleRegister(event)">
                <div class="form-group">
                    <label for="register-username">Username:</label>
                    <input type="text" id="register-username" name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9_\\-]+">
                    <small>3-30 characters, letters, numbers, underscores, and hyphens only</small>
                </div>
                <div class="form-group">
                    <label for="register-email">Email:</label>
                    <input type="email" id="register-email" name="email" required>
                </div>
                <div class="form-group">
                    <label for="register-password">Password:</label>
                    <input type="password" id="register-password" name="password" required minlength="8">
                    <small>At least 8 characters</small>
                </div>
                <div class="form-group">
                    <label for="register-first-name">First Name (optional):</label>
                    <input type="text" id="register-first-name" name="first_name">
                </div>
                <div class="form-group">
                    <label for="register-last-name">Last Name (optional):</label>
                    <input type="text" id="register-last-name" name="last_name">
                </div>
                <div class="form-group">
                    <label for="register-profile-picture">Profile Picture (optional):</label>
                    <input type="file" id="register-profile-picture" name="profile_picture" accept="image/*">
                </div>
                <div class="form-actions">
                    <button type="submit">Register</button>
                    <button type="button" onclick="showLoginModal(); document.getElementById('registerModal').style.display='none'">Already have an account? Login</button>
                </div>
            </form>
        </div>
    `;
    return modal;
}

function createProfileModal() {
    const modal = document.createElement('div');
    modal.id = 'profileModal';
    modal.className = 'auth-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Edit Profile</h2>
                <span class="close" onclick="document.getElementById('profileModal').style.display='none'">&times;</span>
            </div>
            <form id="profileForm" onsubmit="handleProfileUpdate(event)">
                <div class="form-group">
                    <label>Current Profile Picture:</label>
                    <div id="profile-avatar-preview"></div>
                </div>
                <div class="form-group">
                    <label for="profile-picture">New Profile Picture (optional):</label>
                    <input type="file" id="profile-picture" name="profile_picture" accept="image/*">
                </div>
                <div class="form-group">
                    <label for="profile-first-name">First Name:</label>
                    <input type="text" id="profile-first-name" name="first_name">
                </div>
                <div class="form-group">
                    <label for="profile-last-name">Last Name:</label>
                    <input type="text" id="profile-last-name" name="last_name">
                </div>
                <div class="form-group">
                    <label for="profile-bio">Bio:</label>
                    <textarea id="profile-bio" name="bio" rows="3" maxlength="500"></textarea>
                </div>
                <div class="form-actions">
                    <button type="submit">Update Profile</button>
                    <button type="button" onclick="showChangePasswordModal()">Change Password</button>
                </div>
            </form>
        </div>
    `;
    return modal;
}

// Form handlers
async function handleLogin(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    const username = formData.get('username');
    const password = formData.get('password');
    
    await loginUser(username, password);
}

async function handleRegister(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    const userData = {
        username: formData.get('username'),
        email: formData.get('email'),
        password: formData.get('password'),
        first_name: formData.get('first_name'),
        last_name: formData.get('last_name'),
        profile_picture: formData.get('profile_picture')
    };
    
    await registerUser(userData);
}

async function handleProfileUpdate(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    const userData = {
        first_name: formData.get('first_name'),
        last_name: formData.get('last_name'),
        bio: formData.get('bio'),
        profile_picture: formData.get('profile_picture')
    };
    
    try {
        const result = await window.replayHub.auth.updateProfile(userData);
        if (result.success) {
            updateLoginStatus(true);
            document.getElementById('profileModal').style.display = 'none';
            showMessage('Profile updated successfully!', 'success');
        }
    } catch (error) {
        console.error('Profile update error:', error);
        showMessage('Failed to update profile', 'error');
    }
}

// Make form handlers globally accessible
window.handleLogin = handleLogin;
window.handleRegister = handleRegister;
window.handleProfileUpdate = handleProfileUpdate;

// Make modal functions globally accessible
window.showLoginModal = showLoginModal;
window.showRegisterModal = showRegisterModal;
window.showProfileModal = showProfileModal;

// Close modals when clicking outside
window.onclick = function(event) {
    const modals = ['loginModal', 'registerModal', 'profileModal'];
    modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
};

// Initialize authentication when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing authentication...');
    // Add a small delay to ensure auth module is loaded
    setTimeout(initializeAuth, 100);
});

// Also try to initialize if DOM is already loaded
if (document.readyState === 'loading') {
    // DOM is still loading
} else {
    // DOM is already loaded
    setTimeout(initializeAuth, 100);
}

// Global state
let allVideos = []; 
const videoCards = new WeakMap();

// Utility functions
function formatDate(date) {
    const now = new Date();
    const diff = now - date;

    // If less than a day, show hours ago
    if (diff < 86400000) {
        const hours = Math.floor(diff / 3600000);
        return hours <= 0 ? 'Just now' : `${hours} hour${hours > 1 ? 's' : ''} ago`;
    }
    
    // If less than a week, show days ago
    if (diff < 604800000) {
        const days = Math.floor(diff / 86400000);
        return `${days} day${days > 1 ? 's' : ''} ago`;
    }

    // Otherwise show date
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(date);
}

function formatDuration(seconds) {
    if (!seconds) return '0:00';
    
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    let result = '';
    
    if (hrs > 0) {
        result += `${hrs}:${mins < 10 ? '0' : ''}`;
    }
    
    result += `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    
    return result;
}

function formatViews(count) {
    if (count < 1000) return count.toString();
    if (count < 1000000) return `${(count / 1000).toFixed(1)}K`;
    return `${(count / 1000000).toFixed(1)}M`;
}

function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// API functions
async function fetchVideos() {
    try {
        const response = await fetch(`${BASE_URL}/metadata`);
        if (!response.ok) {
            throw new Error(`Failed to fetch videos: ${response.status}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching videos:', error);
        throw error;
    }
}

async function fetchVideo(videoId) {
    try {
        const response = await fetch(`${BASE_URL}/metadata/${videoId}`);
        return await response.json();
    } catch (error) {
        console.error(`Error fetching video ${videoId}:`, error);
        return null;
    }
}

// Add function to update video view count
async function updateVideoView(videoId) {
    try {
        const response = await fetch(`${BASE_URL}/metadata/${videoId}/view`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: currentUser.id
            })
        });
        return await response.json();
    } catch (error) {
        console.error(`Error updating view count for video ${videoId}:`, error);
        return null;
    }
}

async function fetchComments(videoId) {
    try {
        const response = await fetch(`${BASE_URL}/comments/${videoId}`);
        return await response.json();
    } catch (error) {
        console.error(`Error fetching comments for video ${videoId}:`, error);
        return [];
    }
}

async function addComment(videoId, text) {
    try {
        const response = await fetch(`${BASE_URL}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                videoId,
                userId: currentUser.id,
                username: currentUser.name,
                text,
                timestamp: new Date().toISOString()
            })
        });
        return await response.json();
    } catch (error) {
        console.error(`Error adding comment to video ${videoId}:`, error);
        return null;
    }
}

async function addReaction(videoId, reactionType) {
    try {
        const response = await fetch(`${BASE_URL}/reactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                videoId,
                userId: currentUser.id,
                type: reactionType,
                timestamp: new Date().toISOString()
            })
        });
        return await response.json();
    } catch (error) {
        console.error(`Error adding reaction to video ${videoId}:`, error);
        return null;
    }
}

async function responseError(response, fallback) {
    const body = await response.json().catch(() => ({}));
    return new Error(body.error || responseMessage(response.status, fallback));
}

function responseMessage(status, fallback) {
    if (status === 413) return 'The server upload limit was exceeded. Trim or compress the video.';
    if ([429, 502, 503, 504, 507].includes(status)) return 'The server is busy or out of capacity. Retry later or use a smaller clip.';
    return fallback;
}

// Some browsers cannot decode HEVC or AVI. In that case the server will
// inspect the file after upload, as it does for desktop clients.
function readVideoMetadata(file) {
    return new Promise(resolve => {
        const video = document.createElement('video');
        const url = URL.createObjectURL(file);
        const timeout = setTimeout(() => finish({}), 5000);
        function finish(details) {
            clearTimeout(timeout);
            video.onloadedmetadata = video.onerror = null;
            video.removeAttribute('src');
            video.load();
            URL.revokeObjectURL(url);
            resolve(details);
        }
        video.preload = 'metadata';
        video.onerror = () => finish({});
        video.onloadedmetadata = () => {
            const {videoWidth: width, videoHeight: height, duration} = video;
            finish(width && height && Number.isFinite(duration) ? {width, height, duration} : {});
        };
        video.src = url;
    });
}

async function uploadWithStrategy(file, meta, report) {
    const config = await fetchAppConfig();
    const deviceLimit = (navigator.deviceMemory || 4) * 16 * 1024 * 1024;
    const browserLimit = Math.min(config.browser_encoding_max_bytes ?? 64 * 1024 * 1024, deviceLimit);
    if (config.encoding_strategy === 'CLIENT' && file.size <= browserLimit) {
        try {
            return await uploadHlsVideo(file, meta, report);
        } catch (error) {
            // Storage and completion errors may follow successful PUTs. Only retry encoder failures here.
            if (!(error instanceof BrowserEncodingError)) throw error;
        }
    }
    report({phase: 'Checking server encoding capacity', percent: 0});
    const details = await readVideoMetadata(file);
    const token = localStorage.getItem('replay_hub_token') || sessionStorage.getItem('replay_hub_token');
    const check = await fetch(`${BASE_URL}/upload/server-check`, {
        method: 'POST', headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`},
        body: JSON.stringify({size: file.size, ...details}),
    });
    if (!check.ok) throw await responseError(check, 'Could not check server capacity. Please retry.');
    const data = new FormData();
    data.append('file', file);
    for (const field of ['title', 'description', 'uploader']) data.append(field, meta[field]);
    data.append('players', JSON.stringify(meta.players || []));
    return uploadVideo(data, percent => report({phase: 'Uploading for server encoding', percent}));
}

async function uploadVideo(formData, progressCallback) {
    return new Promise((resolve, reject) => {
        const file = formData.get('file');
        
        // If file is larger than 100MB, use chunked upload
        if (file && file.size > 100 * 1024 * 1024) {
            console.log('Large file detected, using chunked upload');
            return uploadLargeFile(formData, progressCallback)
                .then(resolve)
                .catch(reject);
        }
        
        // For smaller files, use traditional upload
        const xhr = new XMLHttpRequest();
        
        xhr.open('POST', `${BASE_URL}/upload`, true);
        
        // Add JWT authentication header if available
        if (window.replayHub && window.replayHub.auth && window.replayHub.auth.isAuthenticated()) {
            const token = localStorage.getItem('replay_hub_token') || sessionStorage.getItem('replay_hub_token');
            if (token) {
                xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            }
        }
        
        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && progressCallback) {
                const progress = (event.loaded / event.total) * 100;
                progressCallback(progress);
                

            }
        };
        
        xhr.onload = function() {
            if (xhr.status === 201 || xhr.status === 202) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    
                    resolve(response);
                } catch (e) {
                    reject(new Error('Invalid response format'));
                }
            } else {
                let message;
                try { message = JSON.parse(xhr.responseText).error; } catch { /* Non-JSON error */ }
                reject(new Error(message || responseMessage(xhr.status, `Upload failed with status: ${xhr.status}`)));
            }
        };
        
        xhr.onerror = function() {
            reject(new Error('Network error during upload'));
        };
        
        xhr.send(formData);
    });
}

// Function to handle large file uploads via chunking
async function uploadLargeFile(formData, progressCallback) {
    const file = formData.get('file');
    const title = formData.get('title');
    const description = formData.get('description');
    const uploader = formData.get('uploader');
    const players = formData.get('players'); // Pass along player data if available
    
    if (!file) {
        throw new Error('No file found in form data');
    }
    
    // Configuration for chunked upload
    const chunkSize = 5 * 1024 * 1024; // 5MB chunks
    const totalChunks = Math.ceil(file.size / chunkSize);
    let uploadedChunks = 0;
    let totalUploaded = 0;
    
    console.log(`Preparing chunked upload: ${totalChunks} chunks of ${chunkSize} bytes`);
    
    // Generate a unique file ID for this upload
    const fileId = `upload_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    
    try {
        // First, send initialization request to let the server know a chunked upload is starting
        const initForm = new FormData();
        initForm.append('action', 'init_chunked_upload');
        initForm.append('title', title);
        initForm.append('description', description);
        initForm.append('uploader', uploader);
        if (players) initForm.append('players', players);
        initForm.append('filename', file.name);
        initForm.append('fileSize', file.size.toString());
        initForm.append('totalChunks', totalChunks.toString());
        initForm.append('fileId', fileId);
        initForm.append('s3', 'true');
        
        // Add authentication header for initialization request
        const initHeaders = {};
        if (window.replayHub && window.replayHub.auth && window.replayHub.auth.isAuthenticated()) {
            const token = localStorage.getItem('replay_hub_token') || sessionStorage.getItem('replay_hub_token');
            if (token) {
                initHeaders['Authorization'] = `Bearer ${token}`;
            }
        }
        
        // Send initialization request
        const initResponse = await fetch(`${BASE_URL}/upload/init`, {
            method: 'POST',
            headers: initHeaders,
            body: initForm
        });
        
        if (!initResponse.ok) {
            throw await responseError(initResponse, 'Could not start the upload. Please retry.');
        }
        
        // Process each chunk
        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
            const start = chunkIndex * chunkSize;
            const end = Math.min(start + chunkSize, file.size);
            const chunk = file.slice(start, end);
            
            // Create a form for this chunk
            const chunkForm = new FormData();
            chunkForm.append('file', chunk, `chunk_${fileId}_${chunkIndex}_of_${totalChunks}`);
            chunkForm.append('fileId', fileId);
            chunkForm.append('chunkIndex', chunkIndex.toString());
            chunkForm.append('totalChunks', totalChunks.toString());
            chunkForm.append('originalFilename', file.name);
            chunkForm.append('s3', 'true');
            
            // Upload this chunk
            try {
                const xhr = new XMLHttpRequest();
                
                await new Promise((resolveChunk, rejectChunk) => {
                    xhr.open('POST', `${BASE_URL}/upload/chunk`, true);
                    
                    // Add JWT authentication header for chunk upload
                    if (window.replayHub && window.replayHub.auth && window.replayHub.auth.isAuthenticated()) {
                        const token = localStorage.getItem('replay_hub_token') || sessionStorage.getItem('replay_hub_token');
                        if (token) {
                            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                        }
                    }
                    
                    xhr.upload.onprogress = (event) => {
                        if (event.lengthComputable) {
                            // Calculate overall progress across all chunks
                            const sent = totalUploaded + chunk.size * event.loaded / event.total;
                            const overallProgress = 100 * sent / file.size;
                            
                            if (progressCallback) {
                                progressCallback(Math.min(overallProgress, 99)); // Cap at 99% until fully complete
                            }
                        }
                    };
                    
                    xhr.onload = function() {
                        if (xhr.status === 200 || xhr.status === 201) {
                            uploadedChunks++;
                            totalUploaded += chunk.size;
                            
                            console.log(`Chunk ${chunkIndex + 1}/${totalChunks} uploaded successfully`);
                            resolveChunk();
                        } else {
                            let message;
                            try { message = JSON.parse(xhr.responseText).error; } catch { /* Proxy response */ }
                            rejectChunk(new Error(message || responseMessage(xhr.status, 'Could not upload this chunk.')));
                        }
                    };
                    
                    xhr.onerror = function() {
                        rejectChunk(new Error('Network error during chunk upload'));
                    };
                    
                    xhr.send(chunkForm);
                });
                
            } catch (chunkError) {
                console.error(`Error uploading chunk ${chunkIndex}:`, chunkError);
                throw new Error(`Failed to upload chunk ${chunkIndex}: ${chunkError.message}`);
            }
        }
        
        // All chunks uploaded, now tell the server to finalize (combine chunks)
        console.log('All chunks uploaded successfully, finalizing...');
        
        const finalizeForm = new FormData();
        finalizeForm.append('action', 'finalize_chunked_upload');
        finalizeForm.append('fileId', fileId);
        finalizeForm.append('filename', file.name);
        finalizeForm.append('totalChunks', totalChunks.toString());
        finalizeForm.append('title', title);
        finalizeForm.append('description', description);
        finalizeForm.append('uploader', uploader);
        if (players) finalizeForm.append('players', players);
        
        // Add authentication header for finalization request
        const finalizeHeaders = {};
        if (window.replayHub && window.replayHub.auth && window.replayHub.auth.isAuthenticated()) {
            const token = localStorage.getItem('replay_hub_token') || sessionStorage.getItem('replay_hub_token');
            if (token) {
                finalizeHeaders['Authorization'] = `Bearer ${token}`;
            }
        }
        
        const finalizeResponse = await fetch(`${BASE_URL}/upload/finalize`, {
            method: 'POST',
            headers: finalizeHeaders,
            body: finalizeForm
        });
        
        if (!finalizeResponse.ok) {
            throw await responseError(finalizeResponse, 'Could not finish the upload. Please retry.');
        }
        
        const responseData = await finalizeResponse.json();
        
        if (progressCallback) {
            progressCallback(100);
        }
        
        return responseData;
        
    } catch (error) {
        console.error('Error during chunked upload:', error);
        throw error;
    }
}

const pendingThumbnails = new WeakMap();
const thumbnailObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || !target.isConnected) continue;
        thumbnailObserver.unobserve(target);
        const load = pendingThumbnails.get(target);
        pendingThumbnails.delete(target);
        if (load) load();
    }
}, {rootMargin: '180px 0px'}) : null;

function loadThumbnailNearScreen(container, load) {
    if (thumbnailObserver) {
        pendingThumbnails.set(container, load);
        thumbnailObserver.observe(container);
    } else {
        load();
    }
}

// DOM utility functions
function createVideoCard(video) {
    // Ensure video object is valid
    if (!video) {
        console.warn('Attempted to create video card with null or undefined video');
        return null;
    }

    const filename = typeof video.s3_url === 'string' ? video.s3_url.split('/').pop().split('.')[0] : '';
    const legacyId = filename.match(/([a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})|([a-f0-9]{32})/i);
    const id = video.short_id || video.id || legacyId?.[0];
    const card = document.createElement(id ? 'a' : 'button');
    if (id) {
        card.href = `video.html?id=${encodeURIComponent(id)}&play=1`;
    } else {
        card.type = 'button';
        card.addEventListener('click', () => alert('Sorry, this video is currently unavailable.'));
    }
    card.className = 'video-card';
    card.dataset.videoId = video.id || '';
    card.dataset.s3Url = video.s3_url || video.hls_manifest_url || '';
    
    // Create the thumbnail container
    const thumbnailContainer = document.createElement('div');
    thumbnailContainer.className = 'thumbnail-container';
    
    if (['pending', 'processing'].includes(video.encoding_status)) {
        window.replayHub.encoding.track(thumbnailContainer, video, result => {
            if (result.found === false) {
                allVideos = allVideos.filter(item => item !== video);
                card.remove();
                return;
            }
            Object.assign(video, result);
            thumbnailContainer.replaceChildren();
            showPreview();
        }, () => allVideos.includes(video));
    } else {
        showPreview();
    }

    function showPreview() {
        if (video.encoding_status === 'failed') {
            const error = document.createElement('span');
            error.className = 'thumbnail-unavailable';
            error.textContent = 'Encoding failed';
            thumbnailContainer.append(error);
            return;
        }

        const images = window.replayHub.images;
        const sources = [...new Set([
            ...(video.gallery_image_urls || []),
            ...images.replaySources(video, BASE_URL)
        ])];
        const unavailable = document.createElement('span');
        unavailable.className = 'thumbnail-unavailable';
        unavailable.textContent = 'Preview unavailable';
        if (sources.length) {
            loadThumbnailNearScreen(thumbnailContainer, async () => {
                const pending = images.spinner();
                thumbnailContainer.prepend(pending);
                const image = await images.load(sources, true);
                if (image) image.className = 'thumbnail';
                pending.replaceWith(image || unavailable);
            });
        } else {
            thumbnailContainer.append(unavailable);
        }

        const duration = document.createElement('span');
        duration.className = 'video-duration';
        duration.textContent = formatDuration(video.duration || 0);
        thumbnailContainer.appendChild(duration);
    }

    // Create video info section
    const videoInfo = document.createElement('div');
    videoInfo.className = 'video-info';
    
    // Create video title
    const title = document.createElement('h3');
    title.className = 'video-title';
    title.textContent = video.title || 'Untitled Video';
    
    // Create uploader/channel name
    const channel = document.createElement('div');
    channel.className = 'video-channel';
    channel.textContent = video.uploader || 'Unknown';
    
    // Create video stats
    const stats = document.createElement('div');
    stats.className = 'video-stats';
    stats.textContent = `${formatViews(video.views || 0)} views • ${formatDate(new Date(video.upload_date || new Date()))}`;
    
    // Create players list if available
    if (video.players && video.players.length > 0) {
        const playersInfo = document.createElement('div');
        playersInfo.className = 'video-players';
        playersInfo.textContent = `Players: ${video.players.join(', ')}`;
        videoInfo.appendChild(playersInfo);
    }
    
    // Add elements to video info
    videoInfo.appendChild(title);
    videoInfo.appendChild(channel);
    videoInfo.appendChild(stats);
    
    // Add all components to the card
    card.appendChild(thumbnailContainer);
    card.appendChild(videoInfo);
    
    return card;
}

// Initialize the page based on current URL
function initPage() {
    const path = window.location.pathname;
    
    const search = document.getElementById('search-bar');
    const searchForm = search?.form;
    if (searchForm && document.getElementById('video-grid')) {
        search.value = new URLSearchParams(location.search).get('q') || '';
        const filter = () => filterVideos(search.value.trim().toLowerCase());
        search.oninput = filter;
        searchForm.onsubmit = (event) => { event.preventDefault(); filter(); };
    }

    // Always initialize authentication buttons first
    initAuthButtons();
    
    // Always initialize upload modal
    initUploadModal();
    
    // Then initialize page-specific functionality
    if (path.endsWith('index.html') || path === '/' || path === '') {
        initHomePage();
    }
    // Note: video.html initialization is now handled by video.js
}

// Initialize the homepage
async function initHomePage() {
    const videoGrid = document.getElementById('video-grid');
    if (!videoGrid) return;
    
    // Show loading state
    videoGrid.innerHTML = '<div class="loading">Loading videos...</div>';
    
    // Fetch videos
    try {
        allVideos = await fetchVideos();
    } catch {
        allVideos = [];
        videoGrid.textContent = 'Could not load videos. Refresh to try again.';
        return;
    }
    const query = document.getElementById('search-bar')?.value || '';
    filterVideos(query.trim().toLowerCase());
}

// Filter videos based on search term
function filterVideos(searchTerm) {
    const videoGrid = document.getElementById('video-grid');
    if (!videoGrid) return;
    
    videoGrid.innerHTML = '';
    
    // Filter videos with valid s3_url first, then apply search filter
    const validVideos = allVideos.filter(
      video => video && (video.s3_url || video.hls_manifest_url)
    );
    
    const filteredVideos = searchTerm 
        ? validVideos.filter(video => {
            return Object.values(video).some(value =>
                String(value).toLowerCase().includes(searchTerm)
            );
        })
        : validVideos;
    
    if (filteredVideos.length === 0) {
        videoGrid.textContent = searchTerm ? 'No videos found' : 'No videos available';
        return;
    }
    
    filteredVideos.forEach(video => {
        if (!videoCards.has(video)) videoCards.set(video, createVideoCard(video));
        videoGrid.appendChild(videoCards.get(video));
    });
}

// Note: initVideoPage function has been moved to video.js for better organization
// This stub remains for compatibility but video.js handles the full implementation

// Initialize authentication buttons
function initAuthButtons() {
    const loginButton = document.getElementById('login-button');
    const registerButton = document.getElementById('register-button');
    
    if (loginButton) {
        loginButton.addEventListener('click', () => {
            console.log('Login button clicked');
            showLoginModal();
        });
    }
    
    if (registerButton) {
        registerButton.addEventListener('click', () => {
            console.log('Register button clicked');
            showRegisterModal();
        });
    }
}

// Wait for DOM to be loaded before initializing
document.addEventListener('DOMContentLoaded', initPage);

// Initialize the upload modal
function initUploadModal() {
    const uploadButton = document.getElementById('upload-button');
    const modalOverlay = document.getElementById('modal-overlay');
    const closeModal = document.getElementById('close-modal');
    const singleUploadTab = document.getElementById('single-upload-tab');
    const bulkUploadTab = document.getElementById('bulk-upload-tab');
    const singleUploadContent = document.getElementById('single-upload');
    const bulkUploadContent = document.getElementById('bulk-upload');
    const uploadForm = document.getElementById('upload-form');
    const bulkUploadForm = document.getElementById('bulk-upload-form');
    const singleDropzone = document.getElementById('single-dropzone');
    const bulkDropzone = document.getElementById('bulk-dropzone');
    const singlePrompt = singleDropzone?.innerHTML;
    const bulkPrompt = bulkDropzone?.innerHTML;
    const progressContainer = document.getElementById('progress-container');
    const uploadProgress = document.getElementById('upload-progress');
    const uploadStatus = document.getElementById('upload-status');
    const uploadList = document.getElementById('upload-list');
    
    console.log('Initializing upload modal');
    console.log('Upload button exists:', !!uploadButton);
    console.log('Modal overlay exists:', !!modalOverlay);
    
    let uploading = false;

    // Selected file for single upload
    let selectedFile = null;
    
    // Array of files for bulk upload
    let selectedBulkFiles = [];
    const completedFiles = new Set();
      // Open modal when upload button is clicked
    if (uploadButton) {
        uploadButton.addEventListener('click', () => {
            console.log('Upload button clicked');
            console.log('Current user state:', currentUser);
            console.log('Modal overlay element:', modalOverlay);
            
            // Check if user is logged in
            if (!currentUser.isLoggedIn) {
                console.log('User not logged in, prompting for login');
                alert('Please log in to upload videos.');
                login();
                return;
            }
            
            if (modalOverlay) {
                // Use the active class instead of display style
                modalOverlay.classList.add('active');
                const limitHint = document.getElementById('upload-size-limit');
                if (limitHint) {
                    fetchAppConfig().then(({ server_upload_max_bytes: limit }) => {
                        limitHint.textContent = limit > 0 ? 'Up to ' + formatFileSize(limit) + ' per video' : '';
                    }).catch(() => {
                        // A temporary configuration failure should not block file selection.
                        limitHint.textContent = '';
                    });
                }
                console.log('Modal displayed - added active class');
                console.log('Modal overlay classes:', modalOverlay.classList.toString());
                
                // Check if modal content exists
                const modal = modalOverlay.querySelector('.modal');
                console.log('Modal content element:', modal);
                if (modal) {
                    console.log('Modal content classes:', modal.classList.toString());
                } else {
                    console.error('Modal content (.modal) not found inside overlay!');
                }
                
                // Pre-fill uploader with current username
                const uploaderInput = document.getElementById('upload-uploader');
                const bulkUploaderInput = document.getElementById('bulk-video-uploader');
                
                if (uploaderInput) {
                    uploaderInput.value = currentUser.name;
                    uploaderInput.disabled = true; // Disable editing
                    console.log('Set uploader input value to:', currentUser.name);
                } else {
                    console.error('video-uploader input not found!');
                }
                
                if (bulkUploaderInput) {
                    bulkUploaderInput.value = currentUser.name;
                    bulkUploaderInput.disabled = true; // Disable editing
                } else {
                    console.error('bulk-video-uploader input not found!');
                }
            } else {
                console.error('Modal overlay not found!');
            }
        });
    } else {
        console.error('Upload button not found during initialization!');
    }
    
    // Close modal when X is clicked
    if (closeModal) {
        closeModal.addEventListener('click', () => {
            if (uploading) return;
            if (modalOverlay) modalOverlay.classList.remove('active');
            resetUploadForm();
        });
    }
    
    // Close modal when clicking outside the modal
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (event) => {
            if (!uploading && event.target === modalOverlay) {
                modalOverlay.classList.remove('active');
                resetUploadForm();
            }
        });
    }
    
    // Tab switching functionality
    if (singleUploadTab && bulkUploadTab) {
        singleUploadTab.addEventListener('click', () => {
            if (uploading) return;
            singleUploadTab.classList.add('active');
            bulkUploadTab.classList.remove('active');
            if (singleUploadContent) singleUploadContent.classList.add('active');
            if (bulkUploadContent) bulkUploadContent.classList.remove('active');
        });
        
        bulkUploadTab.addEventListener('click', () => {
            if (uploading) return;
            bulkUploadTab.classList.add('active');
            singleUploadTab.classList.remove('active');
            if (bulkUploadContent) bulkUploadContent.classList.add('active');
            if (singleUploadContent) singleUploadContent.classList.remove('active');
        });
    }
    
    // Handling file selection for single upload
    if (singleDropzone) {
        // Prevent default browser behavior for drag events
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            singleDropzone.addEventListener(eventName, preventDefaults, false);
        });
        
        function preventDefaults(e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        // Visual feedback for drag events
        ['dragenter', 'dragover'].forEach(eventName => {
            singleDropzone.addEventListener(eventName, () => {
                singleDropzone.classList.add('dragover');
            }, false);
        });
        
        ['dragleave', 'drop'].forEach(eventName => {
            singleDropzone.addEventListener(eventName, () => {
                singleDropzone.classList.remove('dragover');
            }, false);
        });
        
        // Handle dropped files
        singleDropzone.addEventListener('drop', (event) => {
            if (uploading) return;
            if (event.dataTransfer.files.length > 0) {
                const file = event.dataTransfer.files[0];

                selectedFile = file;
                updateSingleDropzoneUI(selectedFile);
            }
        }, false);
        
        // File click selection for single upload
        singleDropzone.addEventListener('click', () => {
            if (uploading) return;
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'video/*';
            
            fileInput.addEventListener('change', (event) => {
                if (event.target.files.length > 0) {
                    const file = event.target.files[0];

                    selectedFile = file;
                    console.log('File selected:', selectedFile.name, 'Size:', formatFileSize(selectedFile.size));
                    updateSingleDropzoneUI(selectedFile);
                }
            });
            
            fileInput.click();
        });
    }
    
    // Handling file selection for bulk upload
    if (bulkDropzone) {
        // Prevent default browser behavior for drag events
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            bulkDropzone.addEventListener(eventName, preventDefaults, false);
        });
        
        function preventDefaults(e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        // Visual feedback for drag events
        ['dragenter', 'dragover'].forEach(eventName => {
            bulkDropzone.addEventListener(eventName, () => {
                bulkDropzone.classList.add('dragover');
            }, false);
        });
        
        ['dragleave', 'drop'].forEach(eventName => {
            bulkDropzone.addEventListener(eventName, () => {
                bulkDropzone.classList.remove('dragover');
            }, false);
        });
        
        // Handle dropped files for bulk upload
        bulkDropzone.addEventListener('drop', (event) => {
            const files = event.dataTransfer.files;
            handleBulkFileSelection(files);
        }, false);
        
        // File click selection for bulk upload
        bulkDropzone.addEventListener('click', () => {
            console.log('Bulk dropzone clicked');
            if (uploading) return;
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'video/*';
            fileInput.multiple = true;
            
            fileInput.addEventListener('change', (event) => {
                handleBulkFileSelection(event.target.files);
            });
            
            fileInput.click();
        });
        
        // Process multiple selected files for bulk upload
        function handleBulkFileSelection(files) {
            if (uploading || !files || files.length === 0) return;
            
            const validFiles = Array.from(files);
            // Add valid files to our collection
            selectedBulkFiles = [...selectedBulkFiles, ...validFiles];
            
            // Update the UI to show selected files
            updateBulkDropzoneUI();
        }
        
        // Update UI with selected bulk files
        function updateBulkDropzoneUI() {
            if (!uploadList) return;
            
            // Show the upload list if we have files
            if (selectedBulkFiles.length > 0) {
                uploadList.style.display = 'block';
                uploadList.innerHTML = '';
                
                // Add each file to the list
                selectedBulkFiles.forEach((file, index) => {
                    const fileItem = document.createElement('div');
                    fileItem.className = 'upload-item';
                    fileItem.innerHTML = `
                        <div class="file-info">
                            <i class="fas fa-file-video"></i>
                            <p class="file-name"></p>
                            <p class="file-size">${formatFileSize(file.size)}</p>
                        </div>
                        <button type="button" class="remove-file" data-index="${index}" aria-label="Remove file">
                            <i class="fas fa-times"></i>
                        </button>
                    `;
                    fileItem.querySelector('.file-name').textContent = file.name;
                    uploadList.appendChild(fileItem);
                });
                
                // Add event listeners to remove buttons
                document.querySelectorAll('.remove-file').forEach(button => {
                    button.addEventListener('click', (e) => {
                        if (uploading) return;
                        const index = parseInt(e.currentTarget.getAttribute('data-index'));
                        selectedBulkFiles.splice(index, 1);
                        updateBulkDropzoneUI();
                    });
                });
            } else {
                // Hide the list if no files
                uploadList.style.display = 'none';
                uploadList.innerHTML = '';
            }
        }
    }
    
    // Handling form submission for single upload
    if (uploadForm) {
        uploadForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            console.log('Form submitted');
            
            // Check authentication before processing upload
            if (!currentUser.isLoggedIn) {
                alert('Please log in to upload videos.');
                return;
            }
            
            const titleInput = document.getElementById('upload-title');
            const descriptionInput = document.getElementById('upload-description');
            const uploaderInput = document.getElementById('upload-uploader');
            const playersInput = document.getElementById('upload-players');
            
            if (!selectedFile) {
                alert('Please select a video file to upload');
                return;
            }
            
            if (!titleInput.value.trim()) {
                alert('Please enter a title for the video');
                titleInput.focus();
                return;
            }
            
            if (!descriptionInput.value.trim()) {
                alert('Please enter a description for the video');
                descriptionInput.focus();
                return;
            }
              // No need to check for username, as it's pre-filled and disabled for logged-in users
            
            if (uploading) return;
            // Show progress bar
            progressContainer?.classList.remove('upload-failed');
            if (uploadProgress) uploadProgress.style.width = '0%';
            if (progressContainer) progressContainer.style.display = 'block';
            if (uploadStatus) uploadStatus.textContent = 'Preparing to upload...';
            
            uploading = true;
            const submit = uploadForm.querySelector('[type=submit]');
            submit.disabled = true;

            const meta = {
                title: titleInput.value.trim(),
                description: descriptionInput.value.trim(),
                uploader: uploaderInput.value.trim(),
                players: playersInput && playersInput.value
                    ? playersInput.value.split(',').map((p) => p.trim())
                    : [],
            };

            try {
                const response = await uploadWithStrategy(selectedFile, meta, ({phase, percent}) => {
                    if (uploadProgress) uploadProgress.style.width = `${percent}%`;
                    if (uploadStatus) uploadStatus.textContent = `${phase}… ${Math.round(percent)}%`;
                });
                console.log('Upload successful:', response);
                
                if (uploadStatus) uploadStatus.textContent = response.encoding_status === 'pending'
                    ? 'Upload received. Your video is processing.' : 'Upload complete!';
                
                // Reload videos after successful upload
                setTimeout(() => {
                    if (modalOverlay) modalOverlay.classList.remove('active');
                    resetUploadForm();
                    uploading = false;
                    submit.disabled = false;
                    
                    // Refresh the video grid if we're on the homepage
                    if (window.location.pathname.endsWith('index.html') || 
                        window.location.pathname === '/' || 
                        window.location.pathname === '') {
                        initHomePage();
                    }
                }, 1500);
                
            } catch (error) {
                uploading = false;
                submit.disabled = false;
                console.error('Error uploading video:', error);
                progressContainer?.classList.add('upload-failed');
                if (uploadStatus) uploadStatus.textContent = `Error: ${error.message}`;
            }
        });
    }
    
    // Handling form submission for bulk upload
    if (bulkUploadForm) {
        bulkUploadForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            console.log('Bulk upload form submitted');
            
            // Check authentication before processing upload
            if (!currentUser.isLoggedIn) {
                alert('Please log in to upload videos.');
                return;
            }
            
            const uploaderInput = document.getElementById('bulk-video-uploader');
            
            if (!selectedBulkFiles || selectedBulkFiles.length === 0) {
                alert('Please select at least one video file to upload');
                return;
            }
              // No need to check for username, as it's pre-filled and disabled for logged-in users
            
            if (uploading) return;
            uploading = true;
            const submit = bulkUploadForm.querySelector('[type=submit]');
            submit.disabled = true;
            // Show progress message
            if (bulkDropzone) {
                bulkDropzone.innerHTML = `<p class="dropzone-text">Uploading ${selectedBulkFiles.length} files. Please wait...</p>`;
            }
            
            // Process each file in sequence
            let successCount = 0;
            
            for (let i = 0; i < selectedBulkFiles.length; i++) {
                const file = selectedBulkFiles[i];
                if (completedFiles.has(file)) {
                    successCount++;
                    continue;
                }
                
                // Update upload list to show current file progress
                if (uploadList) {
                    const items = uploadList.querySelectorAll('.upload-item');
                    if (items[i]) {
                        items[i].querySelector('.file-progress')?.remove();
                        items[i].classList.remove('upload-failed');
                        items[i].classList.add('uploading');
                        items[i].insertAdjacentHTML('beforeend', `
                            <div class="file-progress">
                                <div class="progress-bar">
                                    <div class="progress" style="width: 0%"></div>
                                </div>
                                <div class="progress-text" role="status">Preparing...</div>
                            </div>
                        `);
                    }
                }
                
                // Basic file metadata
                const fileName = file.name.replace(/\.[^.]+$/, '') || `Video ${i+1}`;
                
                try {
                    await uploadWithStrategy(file, {
                        title: fileName, description: `Uploaded on ${new Date().toLocaleDateString()}`,
                        uploader: uploaderInput.value.trim(), players: [],
                    }, ({phase, percent}) => {
                        const item = uploadList?.querySelectorAll('.upload-item')[i];
                        if (item) {
                            item.querySelector('.progress').style.width = `${percent}%`;
                            item.querySelector('.progress-text').textContent = `${phase}… ${Math.round(percent)}%`;
                        }
                    });

                    // Mark as complete in the list
                    if (uploadList) {
                        const items = uploadList.querySelectorAll('.upload-item');
                        if (items[i]) {
                            items[i].classList.remove('uploading');
                            items[i].classList.add('uploaded');
                            const progressText = items[i].querySelector('.progress-text');
                            if (progressText) progressText.textContent = 'Uploaded!';
                        }
                    }
                    
                    completedFiles.add(file);
                    successCount++;
                    
                } catch (error) {
                    console.error(`Error uploading file ${file.name}:`, error);
                    
                    // Mark as failed in the list
                    if (uploadList) {
                        const items = uploadList.querySelectorAll('.upload-item');
                        if (items[i]) {
                            items[i].classList.remove('uploading');
                            items[i].classList.add('upload-failed');
                            const progressText = items[i].querySelector('.progress-text');
                            if (progressText) progressText.textContent = `Failed: ${error.message}`;
                        }
                    }
                }
            }
            
            // Update dropzone with completion message
            if (bulkDropzone) {
                bulkDropzone.innerHTML = `
                    <p class="dropzone-text">Uploads complete!</p>
                    <p class="dropzone-subtext">${successCount} of ${selectedBulkFiles.length} files uploaded successfully.</p>
                `;
            }
            
            // Reload videos after successful upload
            setTimeout(() => {
                uploading = false;
                submit.disabled = false;
                // Only close and reset if all uploads were successful
                if (successCount === selectedBulkFiles.length) {
                    if (modalOverlay) modalOverlay.classList.remove('active');
                    resetUploadForm();
                }
                
                // Refresh the video grid if we're on the homepage
                if (window.location.pathname.endsWith('index.html') || 
                    window.location.pathname === '/' || 
                    window.location.pathname === '') {
                    initHomePage();
                }
            }, 2000);
        });
    }
    
    // Helper function to update the UI after file selection
    function updateSingleDropzoneUI(file) {
        if (!singleDropzone) return;
        
        singleDropzone.innerHTML = `
            <div class="selected-file">
                <i class="fas fa-file-video"></i>
                <p class="file-name"></p>
                <p class="file-size">${formatFileSize(file.size)}</p>
            </div>
        `;
        singleDropzone.querySelector('.file-name').textContent = file.name;
    }

    // Helper function to format file size
    function formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        const unit = bytes >= 1024 ** 3 ? 3 : bytes >= 1024 ** 2 ? 2 : 1;
        const value = Number((bytes / 1024 ** unit).toFixed(1));
        return value + ' ' + ['B', 'KiB', 'MiB', 'GiB'][unit];
    }
      // Helper function to reset the form after upload
    function resetUploadForm() {
        selectedFile = null;
        selectedBulkFiles = [];
        completedFiles.clear();
        
        if (uploadForm) uploadForm.reset();
        if (bulkUploadForm) bulkUploadForm.reset();
        
        // Re-fill username fields for logged-in users
        const uploaderInput = document.getElementById('upload-uploader');
        const bulkUploaderInput = document.getElementById('bulk-video-uploader');
        
        if (currentUser.isLoggedIn) {
            if (uploaderInput) {
                uploaderInput.value = currentUser.name;
                uploaderInput.disabled = true;
            }
            
            if (bulkUploaderInput) {
                bulkUploaderInput.value = currentUser.name;
                bulkUploaderInput.disabled = true;
            }
        } else {
            if (uploaderInput) {
                uploaderInput.disabled = false;
            }
            
            if (bulkUploaderInput) {
                bulkUploaderInput.disabled = false;
            }
        }
        
        if (singleDropzone) singleDropzone.innerHTML = singlePrompt;
        if (bulkDropzone) bulkDropzone.innerHTML = bulkPrompt;

        if (uploadList) {
            uploadList.style.display = 'none';
            uploadList.innerHTML = '';
        }
        
        if (progressContainer) progressContainer.style.display = 'none';
        if (uploadProgress) uploadProgress.style.width = '0%';
    }
}
