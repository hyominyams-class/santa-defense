/* IndexedDB에 현재 캠페인의 자동 저장 또는 일시정지 기록 한 개를 저장한다. */
window.CAMPAIGN_SAVE = (() => {
  let opening;
  function open() {
    if (!opening) opening = new Promise((resolve, reject) => {
      const request = indexedDB.open('santa-defense', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('campaign');
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        request.onsuccess = () => request.result.close();
        reject(new Error('Campaign storage is blocked'));
      };
    }).catch(error => { opening = null; throw error; });
    return opening;
  }

  async function transaction(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('campaign', mode);
      const request = action(tx.objectStore('campaign'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    read: () => transaction('readonly', store => store.get('current')),
    write: checkpoint => transaction('readwrite', store => store.put(checkpoint, 'current')),
    clear: () => transaction('readwrite', store => store.delete('current'))
  };
})();
