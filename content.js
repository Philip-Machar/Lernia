// Ask the Instructor Chrome Extension - Enhanced Premium UI with YouTube Design Language

class AskInstructorExtension {
  constructor() {
    this.sidebar = null;
    this.floatingButton = null;
    this.isSidebarOpen = false;
    this.chatMessages = [];
    this.fullTranscript = null;
    this.transcriptData = [];
    this.videoId = null;
    this.isDarkMode = false;
    this.init();
  }

  init() {
    // Detect dark mode
    this.detectDarkMode();
    
    // Watch for dark mode changes
    this.observeDarkModeChanges();
    
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupExtension());
    } else {
      this.setupExtension();
    }
  }

  detectDarkMode() {
    // Check YouTube's dark mode class
    const html = document.documentElement;
    this.isDarkMode = html.hasAttribute('dark') || 
                     html.getAttribute('data-theme') === 'dark' ||
                     document.querySelector('[dark]') !== null;
  }

  observeDarkModeChanges() {
    // Watch for theme changes
    const observer = new MutationObserver(() => {
      const oldMode = this.isDarkMode;
      this.detectDarkMode();
      if (oldMode !== this.isDarkMode) {
        this.updateTheme();
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dark', 'data-theme']
    });
  }

  updateTheme() {
    if (this.sidebar) {
      this.applySidebarStyles();
    }
    if (this.floatingButton) {
      this.applyFloatingButtonStyles();
    }
  }

  setupExtension() {
    if (!this.isYouTubeVideoPage()) {
      return;
    }

    this.videoId = this.getVideoId();
    
    setTimeout(() => {
      this.createFloatingButton();
      this.createSidebar();
      this.extractTranscript();
    }, 2000);
  }

  isYouTubeVideoPage() {
    return window.location.hostname === 'www.youtube.com' && 
           window.location.pathname.startsWith('/watch');
  }

  getVideoId() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('v');
  }

  async extractTranscript() {
    try {
      console.log('Starting transcript extraction for video:', this.videoId);
      
      if (!this.videoId) {
        console.log('No video ID found');
        this.updateSidebarStatus('Video ID not found', 'error');
        return;
      }

      this.updateSidebarStatus('Extracting transcript...', 'loading');

      const transcript = await this.getYoutubeTranscript(this.videoId);
      
      if (transcript && transcript.length > 0) {
        this.transcriptData = transcript;
        this.fullTranscript = transcript.map(entry => entry.caption).join(' ');
        console.log(`Successfully extracted ${transcript.length} transcript segments`);
        this.updateSidebarStatus('Transcript ready', 'success');
      } else {
        console.log('No transcript found');
        this.updateSidebarStatus('No transcript available', 'warning');
      }
      
    } catch (error) {
      console.error('Error extracting transcript:', error);
      this.updateSidebarStatus('Transcript extraction failed', 'error');
    }
  }

  async getYoutubeTranscript(videoId, language = "en") {
    try {
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      
      console.log('Fetching video page to extract API key...');
      const html = await this.fetchVideoPage(videoUrl);
      const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      
      if (!apiKeyMatch) {
        throw new Error("INNERTUBE_API_KEY not found");
      }
      
      const apiKey = apiKeyMatch[1];
      console.log('Found API key');

      console.log('Calling Innertube API...');
      const playerData = await this.callInnertubeAPI(apiKey, videoId);

      const tracks = playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (!tracks || tracks.length === 0) {
        throw new Error("No captions found");
      }

      let track = tracks.find(t => t.languageCode === language);
      
      if (!track && language === 'en') {
        track = tracks.find(t => t.languageCode.startsWith('en'));
      }
      
      if (!track) {
        track = tracks[0];
        console.log(`Using fallback language: ${track.languageCode}`);
      }

      const baseUrl = track.baseUrl.replace(/&fmt=\w+$/, "");
      console.log('Found caption track, fetching XML...');

      const xml = await this.fetchCaptionXML(baseUrl);
      const transcript = await this.parseCaptionXML(xml);

      console.log(`Successfully parsed ${transcript.length} caption entries`);
      return transcript;

    } catch (error) {
      console.error('Error in getYoutubeTranscript:', error);
      throw error;
    }
  }

  async fetchVideoPage(videoUrl) {
    try {
      const response = await fetch(videoUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.text();
    } catch (error) {
      console.error('Error fetching video page:', error);
      throw new Error('Failed to fetch video page');
    }
  }

  async callInnertubeAPI(apiKey, videoId) {
    try {
      const endpoint = `https://www.youtube.com/youtubei/v1/player?key=${apiKey}`;
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip'
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "ANDROID",
              clientVersion: "20.10.38"
            }
          },
          videoId: videoId
        })
      });

      if (!response.ok) {
        throw new Error(`Innertube API error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error calling Innertube API:', error);
      throw error;
    }
  }

  async fetchCaptionXML(baseUrl) {
    try {
      const response = await fetch(baseUrl);
      
      if (!response.ok) {
        throw new Error(`Caption fetch error: ${response.status}`);
      }
      
      return await response.text();
    } catch (error) {
      console.error('Error fetching caption XML:', error);
      throw error;
    }
  }

  async parseCaptionXML(xml) {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xml, 'text/xml');
      const textElements = xmlDoc.querySelectorAll('text');
      
      const transcript = [];
      
      textElements.forEach(element => {
        const caption = this.decodeHTMLEntities(element.textContent || '');
        const startTime = parseFloat(element.getAttribute('start') || '0');
        const duration = parseFloat(element.getAttribute('dur') || '0');
        
        transcript.push({
          caption: caption,
          startTime: startTime,
          endTime: startTime + duration
        });
      });
      
      return transcript;
    } catch (error) {
      console.error('Error parsing caption XML:', error);
      throw error;
    }
  }

  getTranscriptSnippet(currentTime) {
    if (!this.fullTranscript || this.transcriptData.length === 0) {
      const videoTitle = this.getVideoTitle();
      return `I'm watching "${videoTitle}" at ${this.formatTime(currentTime)}, but transcript is not available.`;
    }

    const contextWindow = 45;
    const startTime = Math.max(0, currentTime - contextWindow);
    const endTime = currentTime + contextWindow;

    const relevantSegments = this.transcriptData.filter(segment => {
      return segment.startTime >= startTime && segment.startTime <= endTime;
    });

    if (relevantSegments.length === 0) {
      const closest = this.transcriptData.reduce((prev, curr) => {
        return (Math.abs(curr.startTime - currentTime) < Math.abs(prev.startTime - currentTime)) ? curr : prev;
      });
      
      const videoTitle = this.getVideoTitle();
      return `In "${videoTitle}" around ${this.formatTime(currentTime)}: "${closest.caption}"`;
    }

    const combinedText = relevantSegments
      .map(segment => segment.caption)
      .join(' ');
    
    const videoTitle = this.getVideoTitle();
    const timeRange = `${this.formatTime(relevantSegments[0].startTime)} - ${this.formatTime(relevantSegments[relevantSegments.length - 1].endTime)}`;
    
    return `In "${videoTitle}" from ${timeRange}: "${combinedText}"`;
  }

  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  getVideoTitle() {
    const titleSelectors = [
      'h1.ytd-watch-metadata yt-formatted-string',
      'h1.ytd-video-primary-info-renderer',
      '#title h1 yt-formatted-string',
      'h1.title yt-formatted-string',
      '.ytd-video-primary-info-renderer h1',
      'h1[class*="title"]',
      'h1'
    ];
    
    for (const selector of titleSelectors) {
      const titleElement = document.querySelector(selector);
      if (titleElement && titleElement.textContent && titleElement.textContent.trim()) {
        return titleElement.textContent.trim();
      }
    }
    
    const pageTitle = document.title.replace(' - YouTube', '');
    return pageTitle || 'this video';
  }

  decodeHTMLEntities(text) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
  }

  updateSidebarStatus(status, type = 'info') {
    if (this.sidebar) {
      const statusElement = this.sidebar.querySelector('.transcript-status');
      if (statusElement) {
        const icons = {
          loading: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="animate-spin">
            <path d="M12 2V6M12 18V22M4.93 4.93L7.76 7.76M16.24 7.76L19.07 4.93M2 12H6M18 12H22M4.93 19.07L7.76 16.24M16.24 16.24L19.07 19.07" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>`,
          success: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 6L9 17L4 12" stroke="#059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`,
          error: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 6L6 18M6 6L18 18" stroke="#DC2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`,
          warning: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 9V13M12 17H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`,
          info: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
            <path d="M12 16V12M12 8H12.01" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`
        };

        statusElement.innerHTML = `
          <div class="status-item">
            ${icons[type] || icons.info}
            <span>${status}</span>
          </div>
        `;
      }
    }
  }

  createFloatingButton() {
    this.floatingButton = document.createElement('div');
    this.floatingButton.id = 'ask-instructor-btn';
    this.applyFloatingButtonStyles();

    this.floatingButton.addEventListener('click', () => this.toggleSidebar());
    this.floatingButton.addEventListener('mouseenter', () => {
      this.floatingButton.style.transform = 'scale(1.05) translateY(-1px)';
    });
    this.floatingButton.addEventListener('mouseleave', () => {
      this.floatingButton.style.transform = 'scale(1) translateY(0)';
    });

    document.body.appendChild(this.floatingButton);
  }

  applyFloatingButtonStyles() {
    if (!this.floatingButton) return;

    const isDark = this.isDarkMode;
    
    this.floatingButton.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2L13.09 8.26L22 9.27L17.5 13.14L18.18 21.02L12 17.77L5.82 21.02L6.5 13.14L2 9.27L10.91 8.26L12 2Z" fill="white"/>
      </svg>
    `;

    this.floatingButton.style.cssText = `
      position: fixed;
      top: 80px;
      right: 24px;
      width: 56px;
      height: 56px;
      background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
      color: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 10000;
      box-shadow: 0 8px 32px rgba(255, 68, 68, 0.3);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      backdrop-filter: blur(10px);
      border: 2px solid rgba(255, 255, 255, 0.1);
    `;
  }

  createSidebar() {
    this.sidebar = document.createElement('div');
    this.sidebar.id = 'ask-instructor-sidebar';
    this.applySidebarStyles();

    this.sidebar.innerHTML = this.getSidebarHTML();
    document.body.appendChild(this.sidebar);

    // Add CSS for animations
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .animate-spin {
        animation: spin 1s linear infinite;
      }
      
      @keyframes slideUp {
        from { 
          opacity: 0; 
          transform: translateY(10px); 
        }
        to { 
          opacity: 1; 
          transform: translateY(0); 
        }
      }
      
      .message-enter {
        animation: slideUp 0.3s ease-out;
      }

      .typing-indicator {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .typing-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #666;
        animation: typing 1.4s infinite ease-in-out;
      }

      .typing-dot:nth-child(1) { animation-delay: -0.32s; }
      .typing-dot:nth-child(2) { animation-delay: -0.16s; }

      @keyframes typing {
        0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
        40% { transform: scale(1); opacity: 1; }
      }
    `;
    document.head.appendChild(style);

    this.addEventListeners();
  }

  applySidebarStyles() {
    if (!this.sidebar) return;

    const isDark = this.isDarkMode;
    
    this.sidebar.style.cssText = `
      position: fixed;
      top: 0;
      right: -440px;
      width: 440px;
      height: 100vh;
      background: ${isDark ? '#0f0f0f' : '#ffffff'};
      border-left: 1px solid ${isDark ? '#303030' : '#e0e0e0'};
      z-index: 10001;
      transition: right 0.4s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
      box-shadow: ${isDark ? 
        '-8px 0 32px rgba(0, 0, 0, 0.8)' : 
        '-8px 0 32px rgba(0, 0, 0, 0.12)'};
      font-family: "YouTube Sans", "Roboto", sans-serif;
    `;
  }

  getSidebarHTML() {
    const isDark = this.isDarkMode;
    
    return `
      <div class="sidebar-header" style="
        padding: 24px;
        border-bottom: 1px solid ${isDark ? '#303030' : '#e0e0e0'};
        background: ${isDark ? '#1a1a1a' : '#f8f9fa'};
        position: relative;
      ">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
          <div style="
            width: 32px;
            height: 32px;
            background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(255, 68, 68, 0.3);
          ">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L13.09 8.26L22 9.27L17.5 13.14L18.18 21.02L12 17.77L5.82 21.02L6.5 13.14L2 9.27L10.91 8.26L12 2Z" fill="white"/>
            </svg>
          </div>
          <div>
            <h2 style="
              margin: 0;
              color: ${isDark ? '#ffffff' : '#030303'};
              font-size: 18px;
              font-weight: 600;
              line-height: 1.3;
            ">AI Video Assistant</h2>
            <div class="transcript-status" style="
              font-size: 13px;
              color: ${isDark ? '#aaaaaa' : '#606060'};
              margin-top: 4px;
            ">
              <div class="status-item">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="animate-spin">
                  <path d="M12 2V6M12 18V22M4.93 4.93L7.76 7.76M16.24 7.76L19.07 4.93M2 12H6M18 12H22M4.93 19.07L7.76 16.24M16.24 16.24L19.07 19.07" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <span>Loading transcript...</span>
              </div>
            </div>
          </div>
        </div>
        
        <button id="close-sidebar" style="
          position: absolute;
          top: 20px;
          right: 20px;
          width: 32px;
          height: 32px;
          background: ${isDark ? '#303030' : '#f1f3f4'};
          border: none;
          border-radius: 50%;
          cursor: pointer;
          color: ${isDark ? '#ffffff' : '#5f6368'};
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        " onmouseover="this.style.background='${isDark ? '#404040' : '#e8eaed'}'" 
           onmouseout="this.style.background='${isDark ? '#303030' : '#f1f3f4'}'">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      
      <div id="chat-messages" style="
        flex: 1;
        padding: 0;
        overflow-y: auto;
        background: ${isDark ? '#0f0f0f' : '#ffffff'};
        scroll-behavior: smooth;
      ">
        <div class="welcome-message" style="
          margin: 24px;
          padding: 20px;
          background: ${isDark ? '#1a1a1a' : '#f0f8ff'};
          border: 1px solid ${isDark ? '#303030' : '#e3f2fd'};
          border-radius: 12px;
          font-size: 14px;
          color: ${isDark ? '#cccccc' : '#1976d2'};
          line-height: 1.5;
        ">
          <div style="display: flex; align-items: flex-start; gap: 12px;">
            <div style="
              width: 28px;
              height: 28px;
              background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              flex-shrink: 0;
              margin-top: 2px;
            ">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L13.09 8.26L22 9.27L17.5 13.14L18.18 21.02L12 17.77L5.82 21.02L6.5 13.14L2 9.27L10.91 8.26L12 2Z" fill="white"/>
              </svg>
            </div>
            <div>
              <div style="font-weight: 600; margin-bottom: 8px;">Welcome! I'm your AI video assistant.</div>
              <div>I'm analyzing this video to provide you with detailed, contextual answers. Ask me anything about the content, concepts, or specific moments in the video.</div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="input-section" style="
        padding: 20px 24px 24px;
        border-top: 1px solid ${isDark ? '#303030' : '#e0e0e0'};
        background: ${isDark ? '#1a1a1a' : '#ffffff'};
      ">
        <div style="
          display: flex;
          gap: 12px;
          align-items: end;
        ">
          <div style="flex: 1; position: relative;">
            <textarea 
              id="question-input" 
              placeholder="Ask about the video content..."
              rows="1"
              style="
                width: 100%;
                min-height: 44px;
                max-height: 120px;
                padding: 12px 16px;
                border: 2px solid ${isDark ? '#303030' : '#e0e0e0'};
                border-radius: 22px;
                font-size: 14px;
                font-family: inherit;
                background: ${isDark ? '#0f0f0f' : '#ffffff'};
                color: ${isDark ? '#ffffff' : '#030303'};
                resize: none;
                outline: none;
                transition: all 0.2s ease;
                box-sizing: border-box;
                line-height: 1.4;
              "
              onfocus="this.style.borderColor='#FF4444'; this.style.boxShadow='0 0 0 1px #FF4444';"
              onblur="this.style.borderColor='${isDark ? '#303030' : '#e0e0e0'}'; this.style.boxShadow='none';"
            ></textarea>
          </div>
          <button 
            id="send-question" 
            style="
              width: 44px;
              height: 44px;
              background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
              color: white;
              border: none;
              border-radius: 50%;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              transition: all 0.2s ease;
              box-shadow: 0 4px 12px rgba(255, 68, 68, 0.3);
              flex-shrink: 0;
            "
            onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 16px rgba(255, 68, 68, 0.4)';"
            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(255, 68, 68, 0.3)';"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  addEventListeners() {
    document.getElementById('close-sidebar').addEventListener('click', () => this.closeSidebar());
    document.getElementById('send-question').addEventListener('click', () => this.sendQuestion());
    
    const input = document.getElementById('question-input');
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendQuestion();
      }
    });

    // Auto-resize textarea
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });
  }

  toggleSidebar() {
    if (this.isSidebarOpen) {
      this.closeSidebar();
    } else {
      this.openSidebar();
    }
  }

  openSidebar() {
    this.sidebar.style.right = '0';
    this.isSidebarOpen = true;
    this.floatingButton.style.opacity = '0';
    setTimeout(() => {
      this.floatingButton.style.display = 'none';
    }, 300);
  }

  closeSidebar() {
    this.sidebar.style.right = '-440px';
    this.isSidebarOpen = false;
    this.floatingButton.style.display = 'flex';
    setTimeout(() => {
      this.floatingButton.style.opacity = '1';
    }, 100);
  }

  getCurrentTimestamp() {
    const video = document.querySelector('video');
    return video ? Math.floor(video.currentTime) : 0;
  }

  async sendQuestion() {
    const input = document.getElementById('question-input');
    const question = input.value.trim();
    
    if (!question) {
      return;
    }

    input.value = '';
    input.style.height = '44px';

    this.addMessageToChat(question, 'user');

    const loadingId = this.addTypingIndicator();

    try {
      const currentTime = this.getCurrentTimestamp();
      const transcriptSnippet = this.getTranscriptSnippet(currentTime);

      const response = await fetch('http://localhost:3000/api/ask-instructor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          transcriptSnippet,
          question,
          timestamp: currentTime,
          videoTitle: this.getVideoTitle(),
          videoId: this.videoId,
          hasTranscript: !!this.fullTranscript,
          transcriptSegments: this.transcriptData.length
        })
      });

      if (!response.ok) {
        console.error(`HTTP error! status: ${response.status}`);
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();

      this.removeMessageFromChat(loadingId);
      this.addMessageToChat(data.answer, 'assistant');

    } catch (error) {
      console.error('Error calling API:', error);
      this.removeMessageFromChat(loadingId);
      
      let errorMessage = 'Sorry, I encountered an error. Please try again.';
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        errorMessage = 'Cannot connect to the backend server. Please make sure the server is running on localhost:3000.';
      } else if (error.message.includes('Server error')) {
        errorMessage = 'Server error occurred. Please check the server logs.';
      }
      
      this.addMessageToChat(errorMessage, 'assistant', true);
    }
  }

  addTypingIndicator() {
    const chatMessages = document.getElementById('chat-messages');
    const messageId = `typing-${Date.now()}`;
    const isDark = this.isDarkMode;
    
    const messageDiv = document.createElement('div');
    messageDiv.id = messageId;
    messageDiv.className = 'message-enter';
    messageDiv.style.cssText = `
      margin: 20px 24px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
    `;
    
    messageDiv.innerHTML = `
      <div style="
        width: 32px;
        height: 32px;
        background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      ">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L13.09 8.26L22 9.27L17.5 13.14L18.18 21.02L12 17.77L5.82 21.02L6.5 13.14L2 9.27L10.91 8.26L12 2Z" fill="white"/>
        </svg>
      </div>
      <div style="
        background: ${isDark ? '#2a2a2a' : '#f1f3f4'};
        border-radius: 18px;
        padding: 16px 20px;
        max-width: 320px;
        flex: 1;
      ">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return messageId;
  }

  addMessageToChat(message, sender, isError = false) {
    const chatMessages = document.getElementById('chat-messages');
    const messageId = `msg-${Date.now()}-${Math.random()}`;
    const isDark = this.isDarkMode;
    
    const messageDiv = document.createElement('div');
    messageDiv.id = messageId;
    messageDiv.className = 'message-enter';
    messageDiv.style.cssText = `
      margin: 20px 24px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      ${sender === 'user' ? 'flex-direction: row-reverse;' : ''}
    `;
    
    if (sender === 'user') {
      messageDiv.innerHTML = `
        <div style="
          width: 32px;
          height: 32px;
          background: ${isDark ? '#4a4a4a' : '#e8f0fe'};
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" stroke="${isDark ? '#ffffff' : '#1a73e8'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div style="
          background: linear-gradient(135deg, #1a73e8 0%, #1557b0 100%);
          color: white;
          border-radius: 18px;
          padding: 12px 16px;
          max-width: 280px;
          font-size: 14px;
          line-height: 1.4;
          word-wrap: break-word;
        ">${this.escapeHtml(message)}</div>
      `;
    } else {
      const content = isError ? 
        `<div style="color: ${isDark ? '#f28b82' : '#d93025'}; display: flex; align-items: center; gap: 8px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
            <path d="M15 9L9 15M9 9L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          ${this.escapeHtml(message)}
        </div>` :
        this.formatAIResponse(message);

      messageDiv.innerHTML = `
        <div style="
          width: 32px;
          height: 32px;
          background: linear-gradient(135deg, #FF4444 0%, #CC0000 100%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L13.09 8.26L22 9.27L17.5 13.14L18.18 21.02L12 17.77L5.82 21.02L6.5 13.14L2 9.27L10.91 8.26L12 2Z" fill="white"/>
          </svg>
        </div>
        <div style="
          background: ${isDark ? '#2a2a2a' : '#f1f3f4'};
          border-radius: 18px;
          padding: 16px 20px;
          max-width: 320px;
          flex: 1;
          font-size: 14px;
          line-height: 1.5;
          color: ${isDark ? '#ffffff' : '#3c4043'};
        ">${content}</div>
      `;
    }
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return messageId;
  }

  formatAIResponse(message) {
    // Enhanced formatting for AI responses with ChatGPT-like styling
    let formatted = this.escapeHtml(message);
    
    // Format headers (## or ###)
    formatted = formatted.replace(/^(#{2,3})\s+(.+)$/gm, '<h3 style="font-weight: 600; margin: 16px 0 8px 0; color: inherit; font-size: 15px;">$2</h3>');
    
    // Format bold text
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight: 600;">$1</strong>');
    
    // Format italic text
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Format code blocks
    formatted = formatted.replace(/```([\s\S]*?)```/g, '<pre style="background: rgba(0,0,0,0.1); padding: 12px; border-radius: 6px; margin: 8px 0; overflow-x: auto; font-family: monospace; font-size: 13px;"><code>$1</code></pre>');
    
    // Format inline code
    formatted = formatted.replace(/`([^`]+)`/g, '<code style="background: rgba(0,0,0,0.1); padding: 2px 4px; border-radius: 3px; font-family: monospace; font-size: 13px;">$1</code>');
    
    // Format numbered lists
    formatted = formatted.replace(/^(\d+)\.\s+(.+)$/gm, '<div style="margin: 4px 0; padding-left: 16px; position: relative;"><span style="position: absolute; left: 0; font-weight: 600; color: #666;">$1.</span>$2</div>');
    
    // Format bullet lists
    formatted = formatted.replace(/^[-•]\s+(.+)$/gm, '<div style="margin: 4px 0; padding-left: 16px; position: relative;"><span style="position: absolute; left: 4px; color: #666;">•</span>$1</div>');
    
    // Format line breaks
    formatted = formatted.replace(/\n\n/g, '</p><p style="margin: 12px 0;">');
    formatted = formatted.replace(/\n/g, '<br>');
    
    // Wrap in paragraph if not already formatted with headers or lists
    if (!formatted.includes('<h3') && !formatted.includes('<div style="margin: 4px 0')) {
      formatted = `<p style="margin: 0;">${formatted}</p>`;
    }
    
    return formatted;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  removeMessageFromChat(messageId) {
    const messageElement = document.getElementById(messageId);
    if (messageElement) {
      messageElement.style.opacity = '0';
      messageElement.style.transform = 'translateY(-10px)';
      setTimeout(() => {
        if (messageElement.parentNode) {
          messageElement.parentNode.removeChild(messageElement);
        }
      }, 200);
    }
  }
}

// Initialize the extension
new AskInstructorExtension();