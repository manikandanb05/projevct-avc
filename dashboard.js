// Dashboard functionality

// Check authentication
async function checkAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) return session.user;

    // Fallback for Demo Mode
    const mockUser = JSON.parse(localStorage.getItem('mockUser'));
    if (mockUser) return mockUser;

    window.location.href = 'index.html';
    return null;
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async function () {
    const user = await checkAuth();

    if (user) {
        // Fetch profile
        const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        const fullName = profile?.full_name || user.user_metadata?.full_name || 'User';

        // Update user name in welcome message
        const welcomeSection = document.querySelector('.welcome-section h1');
        if (welcomeSection) {
            welcomeSection.textContent = `Welcome back, ${fullName.split(' ')[0]}`;
        }

        // Update user profile in sidebar
        const userName = document.querySelector('.user-name');
        if (userName) {
            userName.textContent = fullName;
        }
    }

    // Load recent activity
    loadRecentActivity();

    // Setup file upload
    setupFileUpload();

    // Setup user menu
    setupUserMenu();
});

// File upload functionality
function setupFileUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');

    if (!uploadArea || !fileInput) return;

    // Drag and drop
    uploadArea.addEventListener('dragover', function (e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', function (e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', function (e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    // File input change
    fileInput.addEventListener('change', function (e) {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });
}

// Handle file upload
async function handleFileUpload(file) {
    // Validate file type
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

    if (!validTypes.includes(file.type)) {
        showNotification('Please upload a PDF or DOCX file', 'error');
        return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showNotification('File size must be less than 10MB', 'error');
        return;
    }

    showNotification('Uploading and analyzing resume...', 'info');

    try {
        // 1. Get User (Real or Mock)
        let { data: { user } } = await supabase.auth.getUser();

        // Fallback to Demo User
        if (!user) {
            user = JSON.parse(localStorage.getItem('mockUser'));
        }

        if (!user) throw new Error('User not found');

        // ---------------------------------------------------------
        // DEMO MODE HANDLING
        // ---------------------------------------------------------
        if (user.email === 'demo@example.com' || (user.id && (user.id.startsWith('dev-user') || user.id.startsWith('demo-user')))) {
            console.log('Demo Mode: Simulating upload');

            showNotification('Extracting text and analyzing (Demo)...', 'info');

            let analysisResults;
            try {
                // Ensure pdfjsLib is available even in demo mode
                const textHTML = await extractTextFromFile(file);
                analysisResults = analyzeResumeText(textHTML);
            } catch (err) {
                console.error('Demo Analysis failed:', err);
                analysisResults = {
                    score: 65,
                    summary: 'Demo analysis failed to parse text.',
                    improvements: { 'Error': 'Could not read PDF text.' }
                };
            }

            // Create mock data using REAL analysis results
            const demoAnalysis = {
                id: 'demo-' + Date.now(),
                fileName: file.name,
                uploadDate: new Date().toISOString(),
                status: 'completed',
                score: analysisResults.score,
                summary: analysisResults.summary,
                improvements: analysisResults.improvements, // Store for analysis.html to read
                keySkills: analysisResults.keySkills
            };

            // Save to localStorage
            const demoAnalyses = JSON.parse(localStorage.getItem('demoAnalyses') || '[]');
            demoAnalyses.unshift(demoAnalysis);
            localStorage.setItem('demoAnalyses', JSON.stringify(demoAnalyses));

            showNotification('Analysis complete!', 'success');
            setTimeout(() => {
                window.location.href = `analysis.html?id=${demoAnalysis.id}`;
            }, 1000);
            return;
        }
        // ---------------------------------------------------------

        // 1. Upload to Storage
        const filePath = `${user.id}/${Date.now()}_${file.name}`;

        // Attempt upload
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('resumes')
            .upload(filePath, file);

        let finalFilePath = null;

        if (uploadError) {
            console.warn('Storage upload failed (bucket might be missing), continuing with DB only:', uploadError);
            showNotification('Storage upload failed. Saving metadata only.', 'warning');
        } else {
            console.log('File uploaded:', uploadData);
            finalFilePath = uploadData.path;
        }

        // 2. Create Resume Record
        const { data: resume, error: resumeError } = await supabase
            .from('resumes')
            .insert({
                user_id: user.id,
                file_name: file.name,
                file_path: finalFilePath,
                status: 'analyzed' // skipping 'pending' for demo instant analysis
            })
            .select()
            .single();

        if (resumeError) throw resumeError;

        // 3. Analyze Resume Content (Real Client-Side Analysis)
        showNotification('Extracting text and analyzing...', 'info');

        let analysisResults;
        try {
            const textHTML = await extractTextFromFile(file);
            analysisResults = analyzeResumeText(textHTML);
        } catch (err) {
            console.error('Analysis failed:', err);
            // Fallback if parsing fails
            analysisResults = {
                score: 50,
                summary: 'Could not parse resume text. Please ensure it is a text-based PDF.',
                improvements: { 'Format': 'Upload a standard text-based PDF for better analysis.' }
            };
        }

        // 4. Save Analysis to DB
        const { error: analysisError } = await supabase
            .from('analyses')
            .insert({
                resume_id: resume.id,
                score: analysisResults.score,
                summary: analysisResults.summary,
                improvements: analysisResults.improvements,
                key_skills: analysisResults.keySkills
            });

        if (analysisError) throw analysisError;

        showNotification('Analysis complete!', 'success');

        // Redirect to analysis page
        setTimeout(() => {
            window.location.href = `analysis.html?id=${resume.id}`;
        }, 1000);

    } catch (error) {
        console.error('Upload error:', error);
        showNotification('Upload failed: ' + error.message, 'error');
    }
}

// ----------------------------------------------------
// RESUME ANALYSIS ENGINE
// ----------------------------------------------------

async function extractTextFromFile(file) {
    if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + ' ';
        }
        return fullText;
    }
    // Basic support for text files/other types if needed, else fallback
    return '';
}

function analyzeResumeText(text) {
    const lowerText = text.toLowerCase();

    // 1. SCORING CRITERIA
    let score = 0;
    const improvements = {};
    const keySkills = [];

    // Check for Sections
    const sections = ['experience', 'education', 'skills', 'projects', 'summary', 'objective'];
    let sectionsFound = 0;
    sections.forEach(sec => {
        if (lowerText.includes(sec)) sectionsFound++;
    });

    if (sectionsFound >= 4) score += 20;
    else improvements['Structure'] = `Found only ${sectionsFound} standard sections. Ensure you include Experience, Education, Skills, and Projects.`;

    // Check for Contact Info
    const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text);
    const hasPhone = /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(text);
    const hasLinkedIn = lowerText.includes('linkedin.com');

    if (hasEmail && hasPhone) score += 15;
    else improvements['Contact Info'] = 'Ensure email and phone number are clearly visible.';

    if (hasLinkedIn) score += 5;
    else improvements['Social Proof'] = 'Add your LinkedIn profile link.';

    // Check for Action Verbs
    const actionVerbs = ['managed', 'developed', 'created', 'led', 'analyzed', 'designed', 'implemented', 'improved', 'increased', 'reduced', 'achieved'];
    let verbCount = 0;
    actionVerbs.forEach(verb => {
        if (lowerText.includes(verb)) verbCount++;
    });

    if (verbCount > 5) score += 20;
    else improvements['Action Verbs'] = `Found only ${verbCount} strong action verbs. Use words like 'Managed', 'Developed', 'Achieved' to start bullet points.`;

    // Check for Quantifiable Metrics (numbers)
    const metricsMatches = text.match(/\d+%|\$\d+|\d+ [yY]ears|\d+ [pP]eople/g);
    if (metricsMatches && metricsMatches.length > 3) score += 20;
    else improvements['Metrics'] = 'Add more numbers (e.g., "Increased sales by 20%", "Managed team of 5") to prove your impact.';

    // Keyword/Skills Extraction (Simple list)
    const techKeywords = ['javascript', 'python', 'java', 'c++', 'react', 'node', 'sql', 'aws', 'docker', 'css', 'html', 'agile', 'scrum', 'leadership', 'communication'];
    techKeywords.forEach(kw => {
        if (lowerText.includes(kw)) keySkills.push(kw.charAt(0).toUpperCase() + kw.slice(1));
    });

    if (keySkills.length > 5) score += 20;
    else {
        improvements['Keywords'] = 'Include more relevant industry keywords/skills.';
        score += (keySkills.length * 4); // Partial credit
    }

    // Baseline & Cap
    score = Math.max(10, Math.min(score, 100));

    // Generate Summary
    const summary = `Parsed ${text.length} characters. Found ${keySkills.length} key skills and ${sectionsFound} major sections. Score calculation based on content completeness and impact verbs.`;

    return {
        score,
        summary,
        improvements,
        keySkills
    };
}

// Load recent activity
async function loadRecentActivity() {
    const tableBody = document.getElementById('activityTableBody');
    if (!tableBody) return;

    try {
        let { data: { user } } = await supabase.auth.getUser();

        // ---------------------------------------------------------
        // DEMO MODE LOADING
        // ---------------------------------------------------------
        if (!user) {
            user = JSON.parse(localStorage.getItem('mockUser'));
            if (user && (user.email === 'demo@example.com' || (user.id && (user.id.startsWith('dev-user') || user.id.startsWith('demo-user'))))) {
                const demoAnalyses = JSON.parse(localStorage.getItem('demoAnalyses') || '[]');

                if (demoAnalyses.length === 0) {
                    tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 2rem;">No demo resumes yet. Try uploading one!</td></tr>`;
                    return;
                }

                // Render Demo Data
                tableBody.innerHTML = demoAnalyses.map(analysis => `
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
                            <button class="action-btn" onclick="viewAnalysis('${analysis.id}')">⋮</button>
                        </td>
                    </tr>
                `).join('');
                return;
            }
        }
        // ---------------------------------------------------------

        // Fetch resumes joined with analyses (REAL MODE)
        const { data: analyses, error } = await supabase
            .from('analyses')
            .select(`
                *,
                resumes:resume_id (file_name, upload_date, status)
            `)
            .order('created_at', { ascending: false })
            .limit(5);

        if (error) throw error;

        if (!analyses || analyses.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 2rem;">No resumes analyzed yet. Upload one to get started!</td></tr>`;
            return;
        }

        // Display actual data
        tableBody.innerHTML = analyses.map(analysis => `
            <tr>
                <td>
                    <div class="file-cell">
                        <span class="file-icon">📄</span>
                        <span>${analysis.resumes.file_name}</span>
                    </div>
                </td>
                <td>${formatDate(analysis.resumes.upload_date)}</td>
                <td><span class="status-badge ${analysis.resumes.status}">${capitalizeFirst(analysis.resumes.status)}</span></td>
                <td>
                    <div class="score-cell">
                        <div class="score-bar">
                            <div class="score-fill" style="width: ${analysis.score}%"></div>
                        </div>
                        <span class="score-value">${analysis.score}%</span>
                    </div>
                </td>
                <td>
                    <button class="action-btn" onclick="viewAnalysis('${analysis.resume_id}')">⋮</button>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        console.error('Error loading activity:', error);
        // Only show error text if we really failed and didn't render anything
        if (!tableBody.innerHTML.trim()) {
            tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: red;">Error loading activity</td></tr>`;
        }
    }
}

// View analysis
function viewAnalysis(resumeId) {
    // Only block if it looks like a raw file extension and NOT a UUID or Demo ID
    // (Simplification: Just let the redirect happen, analysis.html logic should handle valid/invalid IDs)
    showNotification('Loading analysis...', 'info');
    setTimeout(() => {
        window.location.href = `analysis.html?id=${resumeId}`;
    }, 500);
}

// Setup user menu
function setupUserMenu() {
    const userMenuBtn = document.querySelector('.user-menu-btn');
    if (!userMenuBtn) return;

    userMenuBtn.addEventListener('click', function (e) {
        e.stopPropagation();

        // Create dropdown menu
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

        const dropdownItemStyle = document.createElement('style');
        dropdownItemStyle.textContent = `
            .user-dropdown .dropdown-item {
                display: flex;
                align-items: center;
                gap: 0.75rem;
                padding: 0.875rem 1rem;
                text-decoration: none;
                color: #374151;
                transition: background 0.2s;
            }
            .user-dropdown .dropdown-item:hover {
                background: #F3F4F6;
            }
        `;
        document.head.appendChild(dropdownItemStyle);

        userMenuBtn.parentElement.style.position = 'relative';
        userMenuBtn.parentElement.appendChild(menu);

        // Close on outside click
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
    localStorage.removeItem('userData'); // Cleanup legacy
    sessionStorage.removeItem('userData'); // Cleanup legacy
    showNotification('Logging out...', 'info');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
}

// Utility functions
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Notification system (reused from auth.js)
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
