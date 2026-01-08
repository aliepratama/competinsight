import { SyncPayload, APP_CONSTANTS } from '@competinsight/shared';

// Used in fetch below
const BASE_URL = APP_CONSTANTS.API_BASE_URL; // http://localhost:3456

// Listen for messages from Content Script
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'SYNC_TO_API') {
    syncToApi(message.payload).then(sendResponse);
    return true;
  }
});

async function syncToApi(payload: SyncPayload) {
  try {
    // 1. Get API Key from storage (set by Popup)
    const { apiKey } = await chrome.storage.local.get('apiKey');

    if (!apiKey) {
      console.error('API Key not found in storage');
      return { success: false, error: 'API Key missing' };
    }

    // 2. POST to Local API
    const response = await fetch(`${BASE_URL}${APP_CONSTANTS.API_ENDPOINTS.SYNC}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
    }

    const result = await response.json();
    console.log('[CompetInsight] Sync success:', result);
    return { success: true, result };

  } catch (error: any) {
    console.error('[CompetInsight] Sync failed:', error);
    return { success: false, error: error.message };
  }
}
