// Profile page functionality

// Profile page functionality

document.addEventListener('DOMContentLoaded', async function () {
    // Check authentication
    const { data: { session } } = await supabase.auth.getSession();

    // Check for Supabase session OR Mock user
    const mockUser = JSON.parse(localStorage.getItem('mockUser'));
    const user = session ? session.user : mockUser;

    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    // Load user profile data
    await loadProfileData(user);

    // Setup form handlers
    setupPasswordForm();
    setupProfileEdit(user);
    setupNotificationToggles();
    setupLogout();
});

// Load profile data
async function loadProfileData(user) {
    let profile = null;

    // Only try to fetch if not in Developer Mode
    if (!user.id.startsWith('dev-user') && !user.id.startsWith('demo-user')) {
        try {
            // Fetch profile from Supabase
            const { data: fetchedProfile, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .single();

            if (error && error.code !== 'PGRST116') { // Ignore not found error if profile doesn't exist yet
                console.error('Error loading profile:', error);
            } else {
                profile = fetchedProfile;
            }
        } catch (fetchError) {
            console.error('Network error loading profile, using mock data:', fetchError);
        }
    }

    const displayData = {
        fullName: profile?.full_name || user.user_metadata?.full_name || 'User',
        email: user.email || 'No email',
        phone: profile?.phone || '',
        location: profile?.location || '',
        jobTitle: profile?.job_title || ''
    };

    // Update profile header
    const profileName = document.querySelector('.profile-header-info h2');
    if (profileName) {
        profileName.textContent = displayData.fullName;
    }

    const profileSubtitle = document.querySelector('.profile-subtitle');
    if (profileSubtitle) {
        profileSubtitle.textContent = displayData.jobTitle || 'No Job Title Set';
    }

    // Update personal information
    const infoValues = document.querySelectorAll('.info-value');
    if (infoValues.length >= 4) {
        infoValues[0].textContent = displayData.fullName;
        infoValues[1].textContent = displayData.email;
        infoValues[2].textContent = displayData.phone || 'Not set';
        infoValues[3].textContent = displayData.location || 'Not set';
    }
}

// Setup password form
function setupPasswordForm() {
    const passwordForm = document.getElementById('passwordForm');
    if (!passwordForm) return;

    passwordForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const currentPassword = passwordForm.querySelector('input[type="password"]:nth-of-type(1)').value;
        const newPassword = passwordForm.querySelector('input[type="password"]:nth-of-type(2)').value;
        const confirmPassword = passwordForm.querySelector('input[type="password"]:nth-of-type(3)').value;

        // Validate
        if (!newPassword || !confirmPassword) {
            showNotification('Please fill in new password fields', 'error');
            return;
        }

        if (newPassword.length < 8) {
            showNotification('New password must be at least 8 characters', 'error');
            return;
        }

        if (newPassword !== confirmPassword) {
            showNotification('New passwords do not match', 'error');
            return;
        }

        // Simulate password update (Supabase requires separate flow or admin rights usually, but we can try updateUser)
        showNotification('Updating password...', 'info');

        const { error } = await supabase.auth.updateUser({ password: newPassword });

        if (error) {
            showNotification('Error updating password: ' + error.message, 'error');
        } else {
            showNotification('Password updated successfully!', 'success');
            passwordForm.reset();
        }
    });
}

// Setup profile edit
function setupProfileEdit(user) {
    const editBtn = document.querySelector('.btn-edit');
    const saveBtn = document.querySelector('.profile-actions .btn-primary');
    const discardBtn = document.querySelector('.profile-actions .btn-secondary');

    if (!editBtn) return;

    editBtn.addEventListener('click', function () {
        // Convert info values to inputs
        const infoItems = document.querySelectorAll('.info-item');

        infoItems.forEach((item, index) => {
            // Skip email (index 1 usually) as it's often read-only or handled differently
            if (index === 1) return;

            const value = item.querySelector('.info-value');
            if (value) {
                const currentValue = value.textContent;
                // Treat "Not set" as empty string
                const actualValue = currentValue === 'Not set' ? '' : currentValue;

                const input = document.createElement('input');
                input.type = 'text';
                input.value = actualValue;
                input.className = 'form-input';
                input.dataset.originalValue = currentValue;

                value.replaceWith(input);
            }
        });

        editBtn.textContent = 'Cancel Edit';
        editBtn.classList.add('editing');
    });

    // Save profile
    if (saveBtn) {
        saveBtn.addEventListener('click', async function () {
            const inputs = document.querySelectorAll('.info-item input');

            if (inputs.length === 0) {
                showNotification('No changes (enable edit mode first)', 'warning');
                return;
            }

            // Collect data based on assumed order: Name, Email(skipped), Phone, Location
            // Actually, we filtered out email (index 1), so inputs list might be: 
            // 0: Name, 1: Phone, 2: Location
            // Need to be careful about selector order.
            // Let's grab specific inputs parent's label to be safe or rely on order if consistent.

            // Re-query based on DOM structure
            const infoItems = document.querySelectorAll('.info-item');

            const fullNameInput = infoItems[0].querySelector('input');
            const phoneInput = infoItems[2].querySelector('input');
            const locationInput = infoItems[3].querySelector('input');

            const updates = {
                id: user.id,
                full_name: fullNameInput ? fullNameInput.value : undefined,
                phone: phoneInput ? phoneInput.value : undefined,
                location: locationInput ? locationInput.value : undefined,
                updated_at: new Date()
            };

            // Save to Supabase (only if not mock user)
            showNotification('Saving profile...', 'info');

            if (!user.id.startsWith('dev-user') && !user.id.startsWith('demo-user')) {
                try {
                    const { error } = await supabase
                        .from('profiles')
                        .upsert(updates);

                    if (error) throw error;
                } catch (saveError) {
                    showNotification('Error saving profile (Network Issues)', 'error');
                    console.error('Save failed:', saveError);
                    return;
                }
            } else {
                console.log('Developer Mode: Profile saved locally mock');
            }

            showNotification('Profile updated successfully!', 'success');

            // Reload page to show updated data
            setTimeout(() => {
                location.reload();
            }, 1000);
        });
    }

    // Discard changes
    if (discardBtn) {
        discardBtn.addEventListener('click', function () {
            location.reload();
        });
    }
}

// Setup notification toggles
function setupNotificationToggles() {
    // ... (Keep existing local storage logic for UI prefs as they are not critical to backend)
    const toggles = document.querySelectorAll('.toggle-switch input');
    const savedPrefs = JSON.parse(localStorage.getItem('notificationPrefs') || '{}');
    toggles.forEach((toggle, index) => {
        const prefKey = `notification_${index}`;
        if (savedPrefs[prefKey] !== undefined) toggle.checked = savedPrefs[prefKey];
        toggle.addEventListener('change', function () {
            savedPrefs[prefKey] = this.checked;
            localStorage.setItem('notificationPrefs', JSON.stringify(savedPrefs));
            const notifType = this.closest('.notification-item').querySelector('.notification-title').textContent;
            showNotification(`${notifType} ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        });
    });
}

// Logout functionality
function setupLogout() {
    const logoutBtn = document.querySelector('.profile-nav-item.logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function (e) {
            e.preventDefault();

            if (confirm('Are you sure you want to logout?')) {
                await supabase.auth.signOut();
                localStorage.removeItem('userData');
                sessionStorage.removeItem('userData');

                showNotification('Logging out...', 'info');

                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1000);
            }
        });
    }
}

// Notification system
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) {
        existing.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span class="notification-icon">${getNotificationIcon(type)}</span>
        <span class="notification-message">${message}</span>
    `;

    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${getNotificationColor(type)};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 10px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        display: flex;
        align-items: center;
        gap: 0.75rem;
        z-index: 10000;
        animation: slideInRight 0.3s ease-out;
        font-weight: 600;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function getNotificationIcon(type) {
    const icons = {
        success: '✓',
        error: '✗',
        warning: '⚠',
        info: 'ℹ'
    };
    return icons[type] || icons.info;
}

function getNotificationColor(type) {
    const colors = {
        success: '#10B981',
        error: '#EF4444',
        warning: '#F59E0B',
        info: '#3B82F6'
    };
    return colors[type] || colors.info;
}
