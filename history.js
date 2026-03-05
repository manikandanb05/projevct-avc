// History page functionality

// History page functionality

// Check authentication
async function checkAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) return session.user;

    const mockUser = JSON.parse(localStorage.getItem('mockUser'));
    if (mockUser) return mockUser;

    window.location.href = 'index.html';
    return null;
}

// Initialize history page
document.addEventListener('DOMContentLoaded', async function () {
    const user = await checkAuth();

    if (user) {
        // Fetch profile for name
        const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        // Update user name
        const userName = document.querySelector('.user-name');
        if (userName) {
            userName.textContent = profile?.full_name || user.user_metadata?.full_name || 'User';
        }
    }

    // Load history
    loadHistory(user);

    // Setup filters
    setupFilters(); // Keeping frontend filtering for simplicity or can implement DB filter
    setupSearch();
    setupUserMenu();
});

// Load history data
async function loadHistory(user) {
    const tableBody = document.getElementById('historyTableBody');
    const emptyState = document.getElementById('emptyState');

    try {
        // ---------------------------------------------------------
        // DEMO MODE LOADING
        // ---------------------------------------------------------
        if (user.email === 'demo@example.com' || (user.id && (user.id.startsWith('dev-user') || user.id.startsWith('demo-user')))) {
            const demoAnalyses = JSON.parse(localStorage.getItem('demoAnalyses') || '[]');

            window.currentAnalyses = demoAnalyses.map(a => ({
                id: a.id,
                resumeId: a.id, // for demo, use same ID
                fileName: a.fileName,
                uploadDate: a.uploadDate,
                status: a.status,
                score: a.score
            }));

            if (!window.currentAnalyses || window.currentAnalyses.length === 0) {
                tableBody.innerHTML = '';
                emptyState.style.display = 'flex';
                return;
            }

            emptyState.style.display = 'none';
            displayAnalyses(window.currentAnalyses);
            return;
        }
        // ---------------------------------------------------------

        const { data: analyses, error } = await supabase
            .from('analyses')
            .select(`
                *,
                resumes:resume_id (file_name, upload_date, status)
            `)
            .order('created_at', { ascending: false });

        if (error) throw error;

        // Store globally for filtering/sorting (client-side simplicity)
        window.currentAnalyses = analyses.map(a => ({
            id: a.id,
            resumeId: a.resume_id,
            fileName: a.resumes.file_name,
            uploadDate: a.resumes.upload_date,
            status: a.resumes.status,
            score: a.score
        }));

        if (!window.currentAnalyses || window.currentAnalyses.length === 0) {
            tableBody.innerHTML = '';
            emptyState.style.display = 'flex';
            return;
        }

        emptyState.style.display = 'none';
        displayAnalyses(window.currentAnalyses);

    } catch (error) {
        console.error('Error loading history:', error);
        showNotification('Error loading history', 'error');
    }
}

// Display analyses in table
function displayAnalyses(analyses) {
    const tableBody = document.getElementById('historyTableBody');

    tableBody.innerHTML = analyses.map((analysis, index) => `
        <tr>
            <td>
                <div class="file-cell">
                    <span class="file-icon">📄</span>
                    <span>${analysis.fileName}</span>
                </div>
            </td>
            <td>${formatDate(analysis.uploadDate)}</td>
            <td><span class="status-badge ${analysis.status}">${capitalizeFirst(analysis.status)}</span></td>
            <td>
                <div class="score-cell">
                    <div class="score-bar">
                        <div class="score-fill" style="width: ${analysis.score}%"></div>
                    </div>
                    <span class="score-value">${analysis.score}%</span>
                </div>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn" onclick="viewAnalysis('${analysis.resumeId}')" title="View Analysis">👁️</button>
                    <button class="action-btn" onclick="downloadReport('${analysis.id}')" title="Download Report">📥</button>
                    <button class="action-btn" onclick="deleteAnalysis('${analysis.resumeId}', '${analysis.fileName}')" title="Delete">🗑️</button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Setup filters
function setupFilters() {
    const filterStatus = document.getElementById('filterStatus');
    const filterDate = document.getElementById('filterDate');
    const sortBy = document.getElementById('sortBy');

    [filterStatus, filterDate, sortBy].forEach(filter => {
        if (filter) {
            filter.addEventListener('change', applyFilters);
        }
    });
}

// Apply filters (Client-side implementation on window.currentAnalyses)
function applyFilters() {
    let analyses = [...(window.currentAnalyses || [])];

    // Filter by status (mock implementation just checks status string)
    const statusFilter = document.getElementById('filterStatus').value;
    if (statusFilter !== 'all') {
        analyses = analyses.filter(a => a.status === statusFilter);
    }

    // Filter by date
    const dateFilter = document.getElementById('filterDate').value;
    if (dateFilter !== 'all') {
        const now = new Date();
        analyses = analyses.filter(a => {
            const analysisDate = new Date(a.uploadDate);
            switch (dateFilter) {
                case 'today':
                    return analysisDate.toDateString() === now.toDateString();
                case 'week':
                    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    return analysisDate >= weekAgo;
                case 'month':
                    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    return analysisDate >= monthAgo;
                default:
                    return true;
            }
        });
    }

    // Sort
    const sortFilter = document.getElementById('sortBy').value;
    switch (sortFilter) {
        case 'date-desc':
            analyses.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
            break;
        case 'date-asc':
            analyses.sort((a, b) => new Date(a.uploadDate) - new Date(b.uploadDate));
            break;
        case 'score-desc':
            analyses.sort((a, b) => b.score - a.score);
            break;
        case 'score-asc':
            analyses.sort((a, b) => a.score - b.score);
            break;
    }

    displayAnalyses(analyses);
}

// Setup search
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    searchInput.addEventListener('input', function () {
        const searchTerm = this.value.toLowerCase();
        let analyses = [...(window.currentAnalyses || [])];

        const filtered = analyses.filter(a =>
            a.fileName.toLowerCase().includes(searchTerm)
        );

        displayAnalyses(filtered);
    });
}

// View analysis
function viewAnalysis(resumeId) {
    showNotification('Loading analysis...', 'info');
    setTimeout(() => {
        window.location.href = `analysis.html?id=${resumeId}`;
    }, 500);
}

// Download report
function downloadReport(analysisId) {
    showNotification('Generating PDF report...', 'info');
    setTimeout(() => {
        showNotification('Report downloaded! (Mock)', 'success');
    }, 2000);
}

// Delete analysis
async function deleteAnalysis(resumeId, fileName) {
    if (!confirm(`Are you sure you want to delete analysis for ${fileName}?`)) {
        return;
    }

    try {
        const { error } = await supabase
            .from('resumes') // Cascade deletes analysis
            .delete()
            .eq('id', resumeId);

        if (error) throw error;

        showNotification(`${fileName} deleted successfully`, 'success');

        // Reload history
        // Fetch fresh data
        const { data: { user } } = await supabase.auth.getUser();
        loadHistory(user);

    } catch (error) {
        console.error('Delete error:', error);
        showNotification('Error deleting analysis', 'error');
    }
}

// Clear all history
async function clearHistory() {
    if (!confirm('Are you sure you want to clear all analysis history? This cannot be undone.')) {
        return;
    }
    // Implementation would require deleting all user resumes
    showNotification('Not implemented in this demo', 'info');
}

// Setup user menu
function setupUserMenu() {
    const userMenuBtn = document.querySelector('.user-menu-btn');
    if (!userMenuBtn) return;

    userMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();

        const existingMenu = document.querySelector('.user-dropdown');
        if (existingMenu) {
            existingMenu.remove();
            return;
        }

        const menu = document.createElement('div');
        menu.className = 'user-dropdown';
        menu.innerHTML = `
            <a href="profile.html" class="dropdown-item">
                <span>👤</span> Profile
            </a>
            <a href="settings.html" class="dropdown-item">
                <span>⚙️</span> Settings
            </a>
            <hr style="margin: 0.5rem 0; border: none; border-top: 1px solid #E5E7EB;">
            <a href="#" class="dropdown-item" onclick="logout()">
                <span>🚪</span> Logout
            </a>
        `;
        // ... (Styles same as before) 
        menu.style.cssText = `
            position: absolute;
            bottom: 100%;
            left: 0;
            right: 0;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 10px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
            margin-bottom: 0.5rem;
            overflow: hidden;
            animation: slideUp 0.2s ease-out;
        `;

        userMenuBtn.parentElement.appendChild(menu);

        setTimeout(() => {
            document.addEventListener('click', function closeMenu() {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            });
        }, 0);
    });
}

// Logout function
async function logout() {
    await supabase.auth.signOut();
    localStorage.removeItem('userData');
    sessionStorage.removeItem('userData');
    showNotification('Logging out...', 'info');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
}

// Utility functions
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return date.toLocaleDateString('en-US', options);
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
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
