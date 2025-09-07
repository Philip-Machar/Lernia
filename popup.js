// Popup script for the Chrome extension
document.addEventListener('DOMContentLoaded', function() {
  // Check if we're on a YouTube page
  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
    const currentTab = tabs[0];
    const isYouTube = currentTab.url && currentTab.url.includes('youtube.com/watch');
    
    const statusDiv = document.getElementById('status');
    
    if (isYouTube) {
      statusDiv.className = 'status success';
      statusDiv.textContent = '✅ Ready to use on this YouTube video!';
    } else {
      statusDiv.className = 'status error';
      statusDiv.textContent = '⚠️ Please navigate to a YouTube video to use this extension';
    }
  });
});
