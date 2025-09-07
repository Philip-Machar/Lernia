// Ask the Instructor Chrome Extension - Content Script with Innertube API

class AskInstructorExtension {
  constructor() {
    this.sidebar = null;
    this.floatingButton = null;
    this.isSidebarOpen = false;
    this.chatMessages = [];
    this.fullTranscript = null;
    this.transcriptData = [];
    this.videoId = null;
    this.init();
  }

  init() {
    // Wait for YouTube to load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupExtension());
    } else {
      this.setupExtension();
    }
  }

  setupExtension() {
    // Only run on YouTube video pages
    if (!this.isYouTubeVideoPage()) {
      return;
    }

    this.videoId = this.getVideoId();
    
    // Wait a bit for YouTube's dynamic content to load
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

  // Extract real YouTube transcript using Innertube API
  async extractTranscript() {
    try {
      console.log('Starting transcript extraction for video:', this.videoId);
      
      if (!this.videoId) {
        console.log('No video ID found');
        this.updateSidebarStatus('❌ Video ID not found');
        return;
      }

      this.updateSidebarStatus('🔄 Extracting transcript...');

      const transcript = await this.getYoutubeTranscript(this.videoId);
      
      if (transcript && transcript.length > 0) {
        this.transcriptData = transcript;
        this.fullTranscript = transcript.map(entry => entry.caption).join(' ');
        console.log(`Successfully extracted ${transcript.length} transcript segments`);
        this.updateSidebarStatus('✅ Transcript loaded');
      } else {
        console.log('No transcript found');
        this.updateSidebarStatus('❌ No transcript available');
      }
      
    } catch (error) {
      console.error('Error extracting transcript:', error);
      this.updateSidebarStatus('❌ Transcript extraction failed');
    }
  }

  // Updated getYoutubeTranscript using Innertube API (2025 method)
  async getYoutubeTranscript(videoId, language = "en") {
    try {
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      
      // Step 1: Get INNERTUBE_API_KEY from video page
      console.log('Fetching video page to extract API key...');
      const html = await this.fetchVideoPage(videoUrl);
      const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      
      if (!apiKeyMatch) {
        throw new Error("INNERTUBE_API_KEY not found");
      }
      
      const apiKey = apiKeyMatch[1];
      console.log('Found API key');

      // Step 2: Call Innertube player API as Android client
      console.log('Calling Innertube API...');
      const playerData = await this.callInnertubeAPI(apiKey, videoId);

      // Step 3: Extract caption track URL
      const tracks = playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (!tracks || tracks.length === 0) {
        throw new Error("No captions found");
      }

      // Find the desired language track
      let track = tracks.find(t => t.languageCode === language);
      
      // Fallback to English variants if exact match not found
      if (!track && language === 'en') {
        track = tracks.find(t => t.languageCode.startsWith('en'));
      }
      
      // Fallback to first available track
      if (!track) {
        track = tracks[0];
        console.log(`Using fallback language: ${track.languageCode}`);
      }

      const baseUrl = track.baseUrl.replace(/&fmt=\w+$/, "");
      console.log('Found caption track, fetching XML...');

      // Step 4: Fetch and parse captions XML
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
      // Parse XML manually since we can't use external libraries in content script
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

  // Get transcript snippet for current timestamp with improved context
  getTranscriptSnippet(currentTime) {
    if (!this.fullTranscript || this.transcriptData.length === 0) {
      const videoTitle = this.getVideoTitle();
      return `I'm watching "${videoTitle}" at ${this.formatTime(currentTime)}, but transcript is not available.`;
    }

    // Find relevant transcript segments around current time
    const contextWindow = 45; // 45 seconds before and after for better context
    const startTime = Math.max(0, currentTime - contextWindow);
    const endTime = currentTime + contextWindow;

    const relevantSegments = this.transcriptData.filter(segment => {
      return segment.startTime >= startTime && segment.startTime <= endTime;
    });

    if (relevantSegments.length === 0) {
      // Find closest segment if no segments in window
      const closest = this.transcriptData.reduce((prev, curr) => {
        return (Math.abs(curr.startTime - currentTime) < Math.abs(prev.startTime - currentTime)) ? curr : prev;
      });
      
      const videoTitle = this.getVideoTitle();
      return `In "${videoTitle}" around ${this.formatTime(currentTime)}: "${closest.caption}"`;
    }

    // Combine relevant segments with timing info
    const combinedText = relevantSegments
      .map(segment => segment.caption)
      .join(' ');
    
    const videoTitle = this.getVideoTitle();
    const timeRange = `${this.formatTime(relevantSegments[0].startTime)} - ${this.formatTime(relevantSegments[relevantSegments.length - 1].endTime)}`;
    
    return `In "${videoTitle}" from ${timeRange}: "${combinedText}"`;
  }

  // Helper to format time as MM:SS
  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  // Get video title with improved selectors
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
    
    // Fallback to page title
    const pageTitle = document.title.replace(' - YouTube', '');
    return pageTitle || 'this video';
  }

  // Decode HTML entities in transcript text
  decodeHTMLEntities(text) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
  }

  // Update sidebar status
  updateSidebarStatus(status) {
    if (this.sidebar) {
      const statusElement = this.sidebar.querySelector('.transcript-status');
      if (statusElement) {
        statusElement.textContent = status;
      }
    }
  }

  createFloatingButton() {
    this.floatingButton = document.createElement('div');
    this.floatingButton.id = 'ask-instructor-btn';
    this.floatingButton.innerHTML = '🤖';
    this.floatingButton.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      width: 50px;
      height: 50px;
      background: #ff0000;
      color: white;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      cursor: pointer;
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      transition: transform 0.2s ease;
    `;

    this.floatingButton.addEventListener('click', () => this.toggleSidebar());
    this.floatingButton.addEventListener('mouseenter', () => {
      this.floatingButton.style.transform = 'scale(1.1)';
    });
    this.floatingButton.addEventListener('mouseleave', () => {
      this.floatingButton.style.transform = 'scale(1)';
    });

    document.body.appendChild(this.floatingButton);
  }

  createSidebar() {
    this.sidebar = document.createElement('div');
    this.sidebar.id = 'ask-instructor-sidebar';
    this.sidebar.style.cssText = `
      position: fixed;
      top: 0;
      right: -400px;
      width: 400px;
      height: 100vh;
      background: white;
      border-left: 1px solid #ddd;
      z-index: 10001;
      transition: right 0.3s ease;
      display: flex;
      flex-direction: column;
      box-shadow: -4px 0 12px rgba(0,0,0,0.1);
    `;

    this.sidebar.innerHTML = `
      <div style="padding: 20px; border-bottom: 1px solid #eee; background: #f8f9fa;">
        <h2 style="margin: 0; color: #333; font-family: Arial, sans-serif;">Ask the Instructor 🤖</h2>
        <div class="transcript-status" style="font-size: 12px; color: #666; margin-top: 5px;">
          🔄 Loading transcript...
        </div>
        <button id="close-sidebar" style="
          position: absolute;
          top: 15px;
          right: 15px;
          background: none;
          border: none;
          font-size: 20px;
          cursor: pointer;
          color: #666;
        ">×</button>
      </div>
      
      <div id="chat-messages" style="
        flex: 1;
        padding: 20px;
        overflow-y: auto;
        background: #fafafa;
      ">
        <div style="
          background: #e3f2fd;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 10px;
          font-family: Arial, sans-serif;
          font-size: 14px;
          color: #1976d2;
        ">
          👋 Hi! I'm your AI instructor. I'm extracting the transcript from this video to provide better answers. Ask me anything!
        </div>
      </div>
      
      <div style="padding: 20px; border-top: 1px solid #eee; background: white;">
        <div style="display: flex; gap: 10px;">
          <input 
            type="text" 
            id="question-input" 
            placeholder="Ask a question about the video..."
            style="
              flex: 1;
              padding: 12px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              font-family: Arial, sans-serif;
            "
          />
          <button 
            id="send-question" 
            style="
              padding: 12px 20px;
              background: #ff0000;
              color: white;
              border: none;
              border-radius: 6px;
              cursor: pointer;
              font-size: 14px;
              font-weight: bold;
            "
          >
            Send
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(this.sidebar);

    // Add event listeners
    document.getElementById('close-sidebar').addEventListener('click', () => this.closeSidebar());
    document.getElementById('send-question').addEventListener('click', () => this.sendQuestion());
    document.getElementById('question-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.sendQuestion();
      }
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
    this.floatingButton.style.display = 'none';
  }

  closeSidebar() {
    this.sidebar.style.right = '-400px';
    this.isSidebarOpen = false;
    this.floatingButton.style.display = 'flex';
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

    // Clear input
    input.value = '';

    // Add user message to chat
    this.addMessageToChat(question, 'user');

    // Show loading message
    const loadingId = this.addMessageToChat('Analyzing video content...', 'assistant', true);

    try {
      const currentTime = this.getCurrentTimestamp();
      const transcriptSnippet = this.getTranscriptSnippet(currentTime);

      // Call backend API with enhanced data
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

      // Remove loading message and add AI response
      this.removeMessageFromChat(loadingId);
      this.addMessageToChat(data.answer, 'assistant');

    } catch (error) {
      console.error('Error calling API:', error);
      this.removeMessageFromChat(loadingId);
      
      // More specific error messages
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        this.addMessageToChat('❌ Cannot connect to the backend server. Please make sure the server is running on localhost:3000.', 'assistant');
      } else if (error.message.includes('Server error')) {
        this.addMessageToChat('❌ Server error occurred. Please check the server logs.', 'assistant');
      } else {
        this.addMessageToChat('❌ Sorry, I encountered an error. Please try again.', 'assistant');
      }
    }
  }

  addMessageToChat(message, sender, isLoading = false) {
    const chatMessages = document.getElementById('chat-messages');
    const messageId = `msg-${Date.now()}-${Math.random()}`;
    
    const messageDiv = document.createElement('div');
    messageDiv.id = messageId;
    messageDiv.style.cssText = `
      margin-bottom: 10px;
      padding: 12px;
      border-radius: 8px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      ${sender === 'user' 
        ? 'background: #007bff; color: white; margin-left: 20px;' 
        : 'background: #f1f3f4; color: #333; margin-right: 20px;'
      }
      ${isLoading ? 'opacity: 0.7; font-style: italic;' : ''}
    `;
    
    messageDiv.textContent = message;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return messageId;
  }

  removeMessageFromChat(messageId) {
    const messageElement = document.getElementById(messageId);
    if (messageElement) {
      messageElement.remove();
    }
  }
}

// Initialize the extension
new AskInstructorExtension();