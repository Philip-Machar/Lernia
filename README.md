# Ask the Instructor 🤖 Chrome Extension

A Chrome extension that adds an AI-powered instructor to YouTube videos, allowing users to ask questions about the content in real-time.

## Features

- 🤖 AI-powered responses using Google's Gemini API
- 📺 Works on any YouTube video page
- 💬 Real-time chat interface with the AI instructor
- ⏱️ Context-aware responses based on video timestamp
- 🎯 Mock transcript system (ready for real transcript integration)

## Quick Start

### 1. Set up the Backend Server

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` and add your Gemini API key:
   ```
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   PORT=3000
   NODE_ENV=development
   ```

3. **Get a Gemini API key:**
   - Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create a new API key
   - Copy it to your `.env` file

4. **Start the server:**
   ```bash
   npm start
   ```
   
   The server will run on `http://localhost:3000`

### 2. Install the Chrome Extension

1. **Open Chrome and go to Extensions:**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)

2. **Load the extension:**
   - Click "Load unpacked"
   - Select the folder containing this project
   - The extension should appear in your extensions list

3. **Test the extension:**
   - Go to any YouTube video (e.g., a coding tutorial)
   - Look for the red 🤖 button in the top-right corner
   - Click it to open the chat sidebar
   - Ask a question about the video content!

## How It Works

1. **Video Detection:** The extension automatically detects when you're on a YouTube video page
2. **Floating Button:** A red 🤖 button appears in the top-right corner
3. **Chat Interface:** Clicking the button opens a sidebar with a chat interface
4. **Context Capture:** When you ask a question, the extension captures the current video timestamp
5. **Mock Transcript:** Currently uses mock transcript data (ready to be replaced with real YouTube transcript extraction)
6. **AI Response:** Your question + transcript snippet is sent to the Gemini API
7. **Instructor Response:** The AI responds as if it were the instructor in the video

## File Structure

```
├── manifest.json          # Chrome extension configuration
├── content.js            # Main extension logic and UI
├── popup.html           # Extension popup interface
├── popup.js             # Popup script
├── server.js            # Node.js backend with Gemini API
├── package.json         # Node.js dependencies
├── env.example          # Environment variables template
└── README.md           # This file
```

## API Endpoints

- `GET /health` - Health check endpoint
- `POST /api/ask-instructor` - Main API endpoint for AI responses

### Request Format:
```json
{
  "transcriptSnippet": "Video transcript text...",
  "question": "User's question about the video",
  "timestamp": 120
}
```

### Response Format:
```json
{
  "answer": "AI instructor's response...",
  "timestamp": 120,
  "success": true
}
```

## Development

### Running in Development Mode

```bash
# Start server with auto-reload
npm run dev
```

### Making Changes

1. **Backend changes:** Restart the server after making changes to `server.js`
2. **Extension changes:** Reload the extension in `chrome://extensions/` after making changes to extension files

## Next Steps (Future Enhancements)

- [ ] Real YouTube transcript extraction
- [ ] Conversation memory/history
- [ ] Multiple AI model support
- [ ] Video bookmarking with questions
- [ ] Export conversation history
- [ ] Custom AI personality settings
- [ ] Support for other video platforms

## Troubleshooting

### Extension not working?
- Make sure you're on a YouTube video page (`youtube.com/watch?v=...`)
- Check that the extension is enabled in `chrome://extensions/`
- Try refreshing the page

### API errors?
- Verify your Gemini API key is correct in the `.env` file
- Make sure the backend server is running on port 3000
- Check the browser console for error messages

### Server won't start?
- Ensure Node.js version 16+ is installed
- Run `npm install` to install dependencies
- Check that port 3000 is not already in use

## License

MIT License - feel free to use and modify as needed!

## Contributing

This is a prototype/demo project. Feel free to fork and enhance it with additional features!
