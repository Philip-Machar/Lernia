// Ask the Instructor Backend Server
const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: ['https://www.youtube.com', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Ask the Instructor API is running' });
});

// Main API endpoint
app.post('/api/ask-instructor', async (req, res) => {
  try {
    const { transcriptSnippet, question, timestamp } = req.body;

    // Validate input
    if (!transcriptSnippet || !question) {
      return res.status(400).json({
        error: 'Missing required fields: transcriptSnippet and question are required'
      });
    }

    // Create the prompt for Gemini
    const prompt = `You are the instructor in this YouTube video. Here is a transcript excerpt from the video:

    "${transcriptSnippet}"

    Question: "${question}"

    Instructions:
    - Answer the question directly, without phrases like "Okay," "So you're asking," or by restating the question.  
    - If the question is directly about this transcript excerpt, answer using the context as if you are the lecturer explaining that part of the video.  
    - If the question goes beyond the transcript (e.g., asks for clarification, more detail, or related examples), you are free to answer using your broader knowledge, while keeping the explanation consistent with the subject and tone of the video.  
    - Always prioritize clarity, helpfulness, accuracy and conciseness.  

    Answer concisely and directly:`;



    // Get the generative model
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Generate response
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const answer = response.text();

    // Return the response
    res.json({
      answer: answer.trim(),
      timestamp: timestamp,
      success: true
    });

  } catch (error) {
    console.error('Error processing request:', error);
    console.error('Error stack:', error.stack);
    
    // Handle specific Gemini API errors
    if (error.message.includes('API_KEY') || error.message.includes('API key')) {
      return res.status(500).json({
        error: 'Gemini API key is not configured properly. Please check your environment variables.'
      });
    }

    if (error.message.includes('quota') || error.message.includes('limit')) {
      return res.status(429).json({
        error: 'API quota exceeded. Please try again later.'
      });
    }

    // Generic error response
    res.status(500).json({
      error: 'An error occurred while processing your request. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET /health',
      'POST /api/ask-instructor'
    ]
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Ask the Instructor API server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
  console.log(`🤖 API endpoint: http://localhost:${PORT}/api/ask-instructor`);
  
  // Check if Gemini API key is configured
  if (!process.env.GEMINI_API_KEY) {
    console.warn('⚠️  WARNING: GEMINI_API_KEY environment variable is not set!');
    console.warn('   Please set your Gemini API key in a .env file or environment variable.');
  } else {
    console.log('✅ Gemini API key is configured');
  }
});

module.exports = app;
