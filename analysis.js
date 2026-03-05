// Analysis page functionality

document.addEventListener('DOMContentLoaded', function () {
    // Check authentication
    const mockUser = localStorage.getItem('mockUser') || sessionStorage.getItem('mockUser');

    if (!mockUser) {
        // Only redirect if no mock user or session exists. For demo, mockUser is enough
        window.location.href = 'index.html';
        return;
    }

    // Load analysis data
    loadAnalysisData();

    // Setup interactions
    setupDownloadButtons();
    setupRescanButton();
    setupOptimizeButton();

    // Animate score circle
    animateScoreCircle();
});

// Load analysis data
function loadAnalysisData() {
    // Try to load demoAnalyses since we are in demo mode
    let analyses = JSON.parse(localStorage.getItem('demoAnalyses') || '[]');
    if (analyses.length === 0) {
        analyses = JSON.parse(localStorage.getItem('analyses') || '[]');
    }

    if (analyses.length === 0) {
        // Use default demo data
        return;
    }

    // Find the current analysis by matching the URL parameter ?id=...
    const urlParams = new URLSearchParams(window.location.search);
    const analysisId = urlParams.get('id');

    // Choose the specific one, or the latest if none specified
    const latestAnalysis = analysisId ? analyses.find(a => a.id === analysisId) || analyses[0] : analyses[0];

    // Update file name in subtitle
    const subtitle = document.querySelector('.analysis-subtitle');
    if (subtitle) {
        const date = new Date(latestAnalysis.uploadDate);
        const formattedDate = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
        const formattedTime = date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });

        subtitle.innerHTML = `Scan completed on ${formattedDate} - ${formattedTime} for <strong>${latestAnalysis.fileName}</strong>`;
    }

    // Update score
    const scoreNumber = document.querySelector('.score-number');
    if (scoreNumber) {
        scoreNumber.textContent = `${latestAnalysis.score}%`;
    }

    const scoreValueLarge = document.querySelector('.score-value-large');
    if (scoreValueLarge) {
        scoreValueLarge.textContent = `${latestAnalysis.score}% Matching`;
    }

    // Update metric scores based on overall score
    updateMetricScores(latestAnalysis.score);
}

// Update metric scores
function updateMetricScores(overallScore) {
    const metrics = document.querySelectorAll('.metric-score');

    if (metrics.length >= 3) {
        // Formatting: slightly higher than overall
        const formattingScore = Math.min(95, overallScore + Math.floor(Math.random() * 10));
        metrics[0].textContent = `${formattingScore}%`;
        metrics[0].nextElementSibling.querySelector('.metric-fill').style.width = `${formattingScore}%`;

        // Relevance: slightly lower than overall
        const relevanceScore = Math.max(70, overallScore - Math.floor(Math.random() * 10));
        metrics[1].textContent = `${relevanceScore}%`;
        metrics[1].nextElementSibling.querySelector('.metric-fill').style.width = `${relevanceScore}%`;

        // Readability: close to overall
        const readabilityScore = overallScore + Math.floor(Math.random() * 6) - 3;
        metrics[2].textContent = `${readabilityScore}%`;
        metrics[2].nextElementSibling.querySelector('.metric-fill').style.width = `${readabilityScore}%`;
    }
}

// Animate score circle
function animateScoreCircle() {
    const scoreCircle = document.querySelector('.score-circle circle:last-child');
    if (!scoreCircle) return;

    const scoreText = document.querySelector('.score-number');
    const targetScore = parseInt(scoreText.textContent);

    // Calculate stroke-dashoffset for the score
    const circumference = 2 * Math.PI * 85; // radius is 85
    const offset = circumference - (targetScore / 100) * circumference;

    // Animate from 0 to target
    let currentScore = 0;
    const duration = 2000; // 2 seconds
    const startTime = Date.now();

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        currentScore = Math.floor(targetScore * progress);
        scoreText.textContent = `${currentScore}%`;

        const currentOffset = circumference - (currentScore / 100) * circumference;
        scoreCircle.style.strokeDashoffset = currentOffset;

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }

    animate();
}

// Setup download buttons
function setupDownloadButtons() {
    const downloadButtons = document.querySelectorAll('.btn-download, .btn-primary');

    downloadButtons.forEach(btn => {
        if (btn.textContent.includes('Download')) {
            btn.addEventListener('click', function () {
                showNotification('Generating PDF report...', 'info');

                setTimeout(() => {
                    showNotification('PDF report downloaded successfully!', 'success');

                    // In a real app, this would trigger actual PDF download
                    // For demo, we'll just show the notification
                }, 2000);
            });
        }
    });
}

// Setup rescan button
function setupRescanButton() {
    const rescanBtn = document.querySelector('.btn-rescan');
    if (!rescanBtn) return;

    rescanBtn.addEventListener('click', function () {
        if (confirm('Are you sure you want to re-scan this resume? This will create a new analysis.')) {
            showNotification('Re-scanning resume...', 'info');

            setTimeout(() => {
                // Generate new random score
                const newScore = Math.floor(Math.random() * 20) + 75;

                // Update analysis
                const analyses = JSON.parse(localStorage.getItem('demoAnalyses') || '[]');
                if (analyses.length > 0) {
                    analyses[0].score = newScore;
                    analyses[0].uploadDate = new Date().toISOString();
                    localStorage.setItem('demoAnalyses', JSON.stringify(analyses));
                }

                showNotification('Re-scan complete!', 'success');

                setTimeout(() => {
                    location.reload();
                }, 1000);
            }, 2500);
        }
    });
}

// Setup optimize button
function setupOptimizeButton() {
    const optimizeBtn = document.querySelector('.btn-optimize');
    if (!optimizeBtn) return;

    optimizeBtn.addEventListener('click', function () {
        showNotification('Opening resume optimizer...', 'info');

        setTimeout(() => {
            showNotification('This feature will help you add missing keywords to your resume!', 'success');

            // In a real app, this would open an editor or modal
            // For demo, we'll show suggestions
            setTimeout(() => {
                alert('Resume Optimization Tips:\n\n' +
                    '1. Add "Agile Methodologies" to your experience section\n' +
                    '2. Include "React.js" in your technical skills\n' +
                    '3. Mention "Accessibility Standards" in relevant projects\n' +
                    '4. Add "WCAG 2.1" compliance experience\n\n' +
                    'Implementing these suggestions could improve your score by ~12%!');
            }, 1000);
        }, 500);
    });
}

// Edit resume button
const editResumeBtn = document.querySelector('.btn-secondary');
if (editResumeBtn && editResumeBtn.textContent.includes('Edit')) {
    editResumeBtn.addEventListener('click', function () {
        showNotification('Opening resume editor...', 'info');

        setTimeout(() => {
            showNotification('This feature allows you to edit your resume directly!', 'success');
        }, 1000);
    });
}

// Navigation
const navLinks = document.querySelectorAll('.header-nav a');
navLinks.forEach(link => {
    link.addEventListener('click', function (e) {
        const href = this.getAttribute('href');

        // Only prevent default for links that don't have .html extension
        if (href && !href.includes('.html') && href !== '#') {
            e.preventDefault();
            showNotification('Navigating...', 'info');

            setTimeout(() => {
                if (href.includes('dashboard')) {
                    window.location.href = 'dashboard.html';
                } else if (href.includes('history')) {
                    window.location.href = 'dashboard.html';
                } else if (href.includes('settings')) {
                    window.location.href = 'profile.html';
                }
            }, 500);
        }
    });
});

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

// Add animation styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
