// Shared by the library and the waiting page. Only unfinished replays poll.
window.replayHub = window.replayHub || {};
window.replayHub.encoding = (() => {
    function track(host, video, onComplete, isCurrent = () => host.isConnected) {
        const panel = document.createElement('div');
        panel.className = 'encoding-progress';
        panel.innerHTML = `
            <div class="encoding-summary">
                <span class="encoding-stage" role="status"></span>
                <strong class="encoding-percent" aria-hidden="true"></strong>
            </div>
            <div class="encoding-track" role="progressbar" aria-label="Overall video encoding">
                <div class="encoding-fill"></div>
            </div>
            <div class="encoding-detail"></div>`;
        host.appendChild(panel);
        const stage = panel.querySelector('.encoding-stage');
        const percent = panel.querySelector('.encoding-percent');
        const bar = panel.querySelector('.encoding-track');
        const fill = panel.querySelector('.encoding-fill');
        const detail = panel.querySelector('.encoding-detail');

        function render(data) {
            const queued = data.encoding_status === 'pending';
            const info = queued ? null : data.encoding_progress;
            const label = queued ? 'Queued' : info?.stage || 'Processing video';
            if (stage.textContent !== label) stage.textContent = label;
            const value = info?.percent;
            if (Number.isFinite(value) && value >= 0 && value <= 100) {
                percent.textContent = value + '%';
                bar.setAttribute('aria-valuenow', value);
                fill.style.width = value + '%';
            } else {
                percent.textContent = '';
                bar.removeAttribute('aria-valuenow');
                fill.style.removeProperty('width');
            }
            if (queued) detail.textContent = 'Waiting for the encoder';
            else if (info?.versions) detail.textContent = `Version ${info.version} of ${info.versions}`;
            else detail.textContent = info?.stage === 'Saving replay' ? 'Almost ready' : '';
        }

        async function poll() {
            if (!isCurrent()) return;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 15000);
            let data;
            try {
                const id = encodeURIComponent(video.id || video.short_id);
                const response = await fetch(`${window.BASE_URL}/api/videos/${id}/encoding-status`, {
                    cache: 'no-store', signal: controller.signal,
                });
                if (!response.ok) throw new Error('Status unavailable');
                data = await response.json();
            } catch {
                detail.textContent = 'Reconnecting…';
            } finally {
                clearTimeout(timeout);
            }
            if (!isCurrent()) return;
            if (data?.found === false || ['ready', 'failed'].includes(data?.encoding_status)) {
                onComplete(data);
                return;
            }
            if (data) render(data);
            setTimeout(poll, document.hidden ? 30000 : 5000);
        }

        render(video);
        poll();
    }

    return { track };
})();
