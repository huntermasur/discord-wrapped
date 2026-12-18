(function () {
  const DATA = window.__WRAPPED_DATA__;
  if (!DATA) return;

  const state = {
    mode: 'story',       // 'story' | 'dashboard'
    scope: 'server',     // 'server' | memberId
    slideIndex: 0,
  };

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const storyView = $('storyView');
  const dashboardView = $('dashboardView');
  const storyProgress = $('storyProgress');
  const storySlideMount = $('storySlideMount');
  const storyPrev = $('storyPrev');
  const storyNext = $('storyNext');
  const storyCounter = $('storyCounter');
  const btnModeStory = $('btnModeStory');
  const btnModeDashboard = $('btnModeDashboard');
  const pickerTrigger = $('pickerTrigger');
  const pickerDropdown = $('pickerDropdown');
  const pickerSearch = $('pickerSearch');
  const pickerList = $('pickerList');
  const pickerAvatar = $('pickerAvatar');
  const pickerLabel = $('pickerLabel');
  const gifModal = $('gifModal');
  const gifModalTitle = $('gifModalTitle');
  const gifModalKicker = $('gifModalKicker');
  const gifModalBody = $('gifModalBody');
  const gifModalClose = $('gifModalClose');
  const toastEl = $('toast');

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString();
  }

  function fmtHour(h) {
    const hr = ((Number(h) % 24) + 24) % 24;
    if (hr === 0) return '12 AM';
    if (hr === 12) return '12 PM';
    return hr < 12 ? `${hr} AM` : `${hr - 12} PM`;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.add('hidden'), 2600);
  }

  function getActiveData() {
    if (state.scope === 'server') {
      return { isServer: true, data: DATA.server };
    }
    return { isServer: false, data: DATA.members[state.scope] || DATA.server };
  }

  function renderGifMedia(gif, compact = false) {
    if (!gif) {
      return `<div class="gif-fallback"><span>No GIFs this month</span></div>`;
    }
    if (gif.videoUrl) {
      const posterAttr = gif.previewUrl ? `poster="${esc(gif.previewUrl)}"` : '';
      return `<video src="${esc(gif.videoUrl)}" ${posterAttr} autoplay loop muted playsinline></video>`;
    }
    const imgSrc = gif.mediaUrl || gif.previewUrl;
    if (imgSrc) {
      return `<img src="${esc(imgSrc)}" alt="${esc(gif.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
        <div class="gif-fallback" style="display:none;">
          <span style="font-size:1.8rem;">🎬</span>
          <span>${esc(gif.title)}</span>
          ${gif.pageUrl ? `<a href="${esc(gif.pageUrl)}" target="_blank" rel="noopener" style="color:var(--cyan);font-size:0.75rem;">Open GIF ↗</a>` : ''}
        </div>`;
    }
    return `<div class="gif-fallback">
      <span style="font-size:${compact ? '1.6rem' : '2.4rem'};">🎬</span>
      <span>${esc(gif.title)}</span>
      ${gif.pageUrl ? `<a href="${esc(gif.pageUrl)}" target="_blank" rel="noopener" style="color:var(--cyan);font-size:0.75rem;">Open GIF ↗</a>` : ''}
    </div>`;
  }

  function renderMonthlyBars(monthly, peakMonthKey) {
    const maxVal = Math.max(1, ...monthly.map((m) => m.count));
    return `<div class="monthly-chart">
      ${monthly
        .map((m) => {
          const pct = Math.max(3, Math.round((m.count / maxVal) * 100));
          const isPeak = m.key === peakMonthKey && m.count > 0;
          return `<div class="bar-col ${isPeak ? 'peak' : ''}" title="${esc(m.label)}: ${fmtNum(m.count)} messages">
            <div class="bar-val">${m.count > 0 ? (m.count >= 1000 ? (m.count / 1000).toFixed(1) + 'k' : m.count) : ''}</div>
            <div class="bar-fill" style="height:${pct}%"></div>
            <div class="bar-lbl">${esc(m.shortLabel)}</div>
          </div>`;
        })
        .join('')}
    </div>`;
  }

  function renderHeatmap(heatmap) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let maxVal = 1;
    for (const row of heatmap) {
      for (const v of row) if (v > maxVal) maxVal = v;
    }

    let html = '<div class="heatmap-wrap"><div class="heatmap-grid">';
    html += '<div></div>';
    for (let h = 0; h < 24; h++) {
      html += `<div class="hm-hour-label">${h % 3 === 0 ? (h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? h + 'a' : h - 12 + 'p') : ''}</div>`;
    }
    for (let d = 0; d < 7; d++) {
      html += `<div class="hm-day-label">${days[d]}</div>`;
      for (let h = 0; h < 24; h++) {
        const val = heatmap[d][h] || 0;
        const intensity = val / maxVal;
        const bg =
          val === 0
            ? 'rgba(255,255,255,0.04)'
            : intensity > 0.75
            ? '#1ed760'
            : intensity > 0.5
            ? '#00d2ff'
            : intensity > 0.25
            ? '#5865f2'
            : 'rgba(88,101,242,0.38)';
        html += `<div class="hm-cell" style="background:${bg}" title="${days[d]} ${fmtHour(h)}: ${fmtNum(val)} msgs"></div>`;
      }
    }
    html += '</div></div>';
    return html;
  }

  function renderGifsByMonthGrid(byMonth, isServer) {
    return `<div class="gif-month-grid">
      ${byMonth
        .map((m, idx) => {
          if (!m.topGif) {
            return `<div class="gif-month-card empty">
              <div class="gif-month-thumb">
                <span class="gif-month-pill">${esc(m.shortLabel)}</span>
                <span style="font-size:0.76rem;color:var(--text-muted);">No GIFs</span>
              </div>
              <div class="gif-month-body">
                <div class="gif-month-title">—</div>
                <div class="gif-month-sub">0 GIFs sent</div>
              </div>
            </div>`;
          }
          const top = m.topGif;
          const sub = isServer && top.topSender
            ? `Top poster: ${top.topSender.name} (${top.topSender.count}×)`
            : `${fmtNum(m.totalGifs)} total GIFs in ${m.shortLabel}`;
          return `<div class="gif-month-card" data-month-idx="${idx}">
            <div class="gif-month-thumb">
              ${renderGifMedia(top, true)}
              <span class="gif-month-pill">${esc(m.shortLabel)}</span>
              <span class="gif-count-pill">${fmtNum(top.count)}×</span>
            </div>
            <div class="gif-month-body">
              <div class="gif-month-title" title="${esc(top.title)}">${esc(top.title)}</div>
              <div class="gif-month-sub">${esc(sub)}</div>
            </div>
          </div>`;
        })
        .join('')}
    </div>`;
  }

  function openMonthGifModal(monthEntry) {
    if (!monthEntry || !monthEntry.topGif) return;
    gifModalKicker.textContent = `${monthEntry.label.toUpperCase()} • ${fmtNum(monthEntry.totalGifs)} TOTAL GIFS (${fmtNum(monthEntry.uniqueGifs)} UNIQUE)`;
    gifModalTitle.textContent = `#1 GIF of ${monthEntry.label}: ${monthEntry.topGif.title}`;

    const top = monthEntry.topGif;
    const runnerUpsHtml =
      monthEntry.runnerUps && monthEntry.runnerUps.length > 0
        ? `<h4 style="margin-top:20px;font-size:0.86rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;">Runner-Up GIFs in ${esc(monthEntry.shortLabel)}</h4>
           <div class="runnerup-list">
             ${monthEntry.runnerUps
               .map(
                 (g, i) => `<div class="gif-month-card" style="cursor:default;">
                   <div class="gif-month-thumb">
                     ${renderGifMedia(g, true)}
                     <span class="gif-month-pill">#${i + 2}</span>
                     <span class="gif-count-pill">${fmtNum(g.count)}×</span>
                   </div>
                   <div class="gif-month-body">
                     <div class="gif-month-title">${esc(g.title)}</div>
                     <div class="gif-month-sub">${g.topSender ? esc(g.topSender.name) : esc(g.provider)}</div>
                   </div>
                 </div>`
               )
               .join('')}
           </div>`
        : '';

    gifModalBody.innerHTML = `
      <div class="gif-hero-layout" style="grid-template-columns:minmax(180px,240px) 1fr;">
        <div class="gif-media-frame">${renderGifMedia(top)}</div>
        <div>
          <div style="font-size:2rem;font-weight:900;color:var(--pink);">${fmtNum(top.count)}× used</div>
          <div style="color:var(--text-muted);margin-top:4px;font-size:0.9rem;">
            Shared by ${fmtNum(top.uniqueSenders)} member${top.uniqueSenders === 1 ? '' : 's'} via ${esc(top.provider)}
          </div>
          ${
            top.topSender
              ? `<div style="margin-top:12px;display:flex;align-items:center;gap:8px;font-size:0.88rem;">
                   <img class="mini-avatar" style="width:24px;height:24px;" src="${esc(top.topSender.avatar)}" alt="" />
                   <span>Biggest fan: <strong>${esc(top.topSender.name)}</strong> (${fmtNum(top.topSender.count)}×)</span>
                 </div>`
              : ''
          }
          ${
            top.pageUrl
              ? `<div style="margin-top:14px;"><a class="btn-secondary" style="display:inline-block;text-decoration:none;padding:8px 14px;font-size:0.8rem;" href="${esc(top.pageUrl)}" target="_blank" rel="noopener">Open Original GIF ↗</a></div>`
              : ''
          }
        </div>
      </div>
      ${runnerUpsHtml}
    `;
    gifModal.classList.remove('hidden');
  }

  function buildSlides() {
    const { isServer, data } = getActiveData();
    const ov = data.overview;
    const act = data.activity;
    const subjectName = isServer ? DATA.meta.guild.name : data.profile.displayName;
    const novelsEq = (ov.wordCount / 75000).toFixed(2);

    const slides = [];

    // 1. Intro
    slides.push(() => {
      const emblem = isServer
        ? DATA.meta.guild.icon
          ? `<img src="${esc(DATA.meta.guild.icon)}" alt="" />`
          : esc(DATA.meta.guild.name.slice(0, 2).toUpperCase())
        : `<img src="${esc(data.profile.avatar)}" alt="" />`;

      return `<div class="story-slide hero-center">
        <div class="hero-emblem">${emblem}</div>
        <div class="slide-kicker">${isServer ? 'DISCORD SERVER WRAPPED' : 'PERSONAL DISCORD WRAPPED'} • ${esc(DATA.meta.rangeLabel)}</div>
        <h1 class="slide-title gradient-text">${esc(subjectName)}</h1>
        <p class="slide-subtitle">
          ${
            isServer
              ? `We scanned ${fmtNum(DATA.meta.activeChannels)} active channels and ${fmtNum(DATA.meta.activeMembers)} members to uncover your community's year in chat.`
              : `Rank #${data.profile.rank} of ${fmtNum(data.profile.totalMembers)} active members in ${esc(DATA.meta.guild.name)} — top ${data.profile.topPercent}% of the server.`
          }
        </p>
        <div class="hero-chips">
          <span class="chip">💬 ${fmtNum(ov.messageCount)} Messages</span>
          <span class="chip">🎬 ${fmtNum(ov.gifCount)} GIFs</span>
          <span class="chip">🔥 ${fmtNum(ov.reactionsReceived)} Reactions</span>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;">
          <button class="btn-primary" id="btnStartStory">Unwrap Your Year →</button>
          <button class="btn-secondary" id="btnJumpDash">Explore Full Dashboard</button>
        </div>
      </div>`;
    });

    // 2. Big Numbers
    slides.push(() => `<div class="story-slide">
      <div class="slide-kicker">THE BIG NUMBERS</div>
      <h2 class="slide-title">${isServer ? 'Your server had a LOT to say.' : 'You showed up all year long.'}</h2>
      <p class="slide-subtitle">${esc(DATA.meta.startDate.slice(0, 10))} to ${esc(DATA.meta.endDate.slice(0, 10))}</p>
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-value" style="color:var(--green)">${fmtNum(ov.messageCount)}</div>
          <div class="stat-label">Total Messages</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--cyan)">${fmtNum(ov.wordCount)}</div>
          <div class="stat-label">Words Typed (${ov.avgWordsPerMessage} avg/msg)</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--pink)">${fmtNum(ov.gifCount)}</div>
          <div class="stat-label">GIFs Dropped</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--gold)">${fmtNum(ov.reactionsReceived)}</div>
          <div class="stat-label">Reactions Received</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--purple)">${fmtNum(ov.activeDays)}</div>
          <div class="stat-label">Active Days (${ov.longestStreak}-day streak!)</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:#ff7a45">${fmtNum(ov.imageCount + ov.videoCount)}</div>
          <div class="stat-label">Images & Videos Shared</div>
        </div>
      </div>
      <div class="fun-callout">
        📚 That's <strong>${fmtNum(ov.wordCount)} words</strong> — roughly <strong>${novelsEq} full-length novels</strong> written in Discord!
        ${!isServer ? ` You accounted for <strong>${data.profile.serverShare}%</strong> of the entire server's messages.` : ''}
      </div>
    </div>`);

    // 3. Monthly Momentum
    slides.push(() => `<div class="story-slide">
      <div class="slide-kicker">MONTHLY MOMENTUM</div>
      <h2 class="slide-title">${act.peakMonth ? `${esc(act.peakMonth.label)} was peak energy.` : 'Your year by month'}</h2>
      <p class="slide-subtitle">
        ${
          act.peakMonth
            ? `${fmtNum(act.peakMonth.count)} messages fired off in ${esc(act.peakMonth.label)} alone.`
            : ''
        }
        ${act.busiestDay ? ` Single busiest day: <strong>${esc(act.busiestDay.date)}</strong> (${fmtNum(act.busiestDay.count)} messages).` : ''}
      </p>
      ${renderMonthlyBars(act.monthly, act.peakMonth?.key)}
      <div class="fun-callout">
        📈 Averaged <strong>${fmtNum(ov.avgMessagesPerActiveDay)} messages</strong> per active day, with <strong>${fmtNum(ov.conversationStarts)}</strong> dead-chat revivals after 2+ hours of silence.
      </div>
    </div>`);

    // 4. Discord Clock & Heatmap
    slides.push(() => `<div class="story-slide">
      <div class="slide-kicker">YOUR DISCORD CLOCK</div>
      <h2 class="slide-title">${act.chronotype.emoji} ${esc(act.chronotype.label)}</h2>
      <p class="slide-subtitle">
        ${esc(act.chronotype.desc)} Peak hour was <strong>${fmtHour(act.peakHour)}</strong>, and <strong>${esc(act.peakDay)}s</strong> hit hardest.
      </p>
      ${renderHeatmap(act.heatmap)}
    </div>`);

    // 5. Top Channels
    slides.push(() => {
      const maxCh = Math.max(1, data.topChannels[0]?.count || 1);
      return `<div class="story-slide">
        <div class="slide-kicker">WHERE IT ALL HAPPENED</div>
        <h2 class="slide-title">${data.topChannels[0] ? `#${esc(data.topChannels[0].name)} was home base.` : 'Top Channels'}</h2>
        <p class="slide-subtitle">The channels & threads where the most messages landed.</p>
        <div class="rank-list">
          ${data.topChannels
            .slice(0, 6)
            .map(
              (ch, i) => `<div class="rank-row">
                <div class="rank-row-top">
                  <div class="rank-name"><span class="rank-num">#${i + 1}</span><span>${ch.isThread ? '🧵' : '#'} ${esc(ch.name)}</span></div>
                  <div style="font-size:0.84rem;font-weight:700;">${fmtNum(ch.count)} <span style="color:var(--text-muted)">(${ch.share}%)</span></div>
                </div>
                <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${Math.round((ch.count / maxCh) * 100)}%"></div></div>
                ${
                  ch.champion
                    ? `<div class="rank-champ"><img class="mini-avatar" src="${esc(ch.champion.avatar)}" alt="" /> Channel Champion: <strong>${esc(ch.champion.name)}</strong> (${fmtNum(ch.champion.count)} msgs)</div>`
                    : ''
                }
              </div>`
            )
            .join('')}
        </div>
      </div>`;
    });

    // 6. GIF of the Year
    slides.push(() => {
      const goty = data.gifs.gifOfTheYear;
      return `<div class="story-slide">
        <div class="slide-kicker">GIF OF THE YEAR</div>
        <h2 class="slide-title">${goty ? `One GIF ruled them all.` : 'No GIFs detected this year'}</h2>
        <p class="slide-subtitle">
          Out of <strong>${fmtNum(data.gifs.totalGifs)}</strong> total GIFs (${fmtNum(data.gifs.uniqueGifs)} unique), this reaction was undefeated.
        </p>
        ${
          goty
            ? `<div class="gif-hero-layout">
                 <div class="gif-media-frame">${renderGifMedia(goty)}</div>
                 <div>
                   <div class="badge-pill" style="display:inline-block;margin-bottom:10px;color:var(--pink);border-color:rgba(255,78,205,0.4);">#1 MOST USED GIF</div>
                   <h3 style="font-size:1.6rem;font-weight:900;margin-bottom:8px;">${esc(goty.title)}</h3>
                   <div style="font-size:2.4rem;font-weight:900;color:var(--green);line-height:1.1;">${fmtNum(goty.count)} times</div>
                   <p style="color:var(--text-muted);margin-top:8px;font-size:0.92rem;">
                     Shared by ${fmtNum(goty.uniqueSenders)} member${goty.uniqueSenders === 1 ? '' : 's'} • Source: ${esc(goty.provider)}
                   </p>
                   ${
                     goty.topSender
                       ? `<div style="margin-top:14px;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,0.06);">
                            <img class="mini-avatar" style="width:28px;height:28px;" src="${esc(goty.topSender.avatar)}" alt="" />
                            <div style="font-size:0.86rem;">Top poster: <strong>${esc(goty.topSender.name)}</strong> (${fmtNum(goty.topSender.count)}×)</div>
                          </div>`
                       : ''
                   }
                 </div>
               </div>`
            : `<div class="fun-callout">No GIFs were found in this view. Try switching to Entire Server!</div>`
        }
      </div>`;
    });

    // 7. MOST USED GIF BY MONTH (Signature Feature!)
    slides.push(() => `<div class="story-slide">
      <div class="slide-kicker">SIGNATURE RECAP • GIF TIMELINE</div>
      <h2 class="slide-title">Most Used GIF by Month</h2>
      <p class="slide-subtitle">The #1 reaction GIF that defined every single month. Click any month to see runner-ups!</p>
      ${renderGifsByMonthGrid(data.gifs.byMonth, isServer)}
    </div>`);

    // 8. Superlatives (Server) or Archetype (Member)
    slides.push(() => {
      if (isServer) {
        return `<div class="story-slide">
          <div class="slide-kicker">COMMUNITY AWARDS</div>
          <h2 class="slide-title">Server Superlatives</h2>
          <p class="slide-subtitle">Click any award winner to jump straight into their personal Wrapped!</p>
          <div class="awards-grid">
            ${data.superlatives
              .slice(0, 8)
              .map(
                (a) => `<div class="award-card" data-jump-member="${esc(a.memberId)}">
                  <div class="award-top"><span class="award-emoji">${a.emoji}</span><span class="award-title">${esc(a.title)}</span></div>
                  <div class="award-winner"><img src="${esc(a.avatar)}" alt="" /><span class="award-winner-name">${esc(a.memberName)}</span></div>
                  <div class="award-stat">${esc(a.statLabel)}</div>
                  <div class="award-desc">${esc(a.description)}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>`;
      }
      const arch = data.archetype;
      return `<div class="story-slide">
        <div class="slide-kicker">YOUR DISCORD ARCHETYPE</div>
        <div class="archetype-spotlight">
          <div class="archetype-badge">${arch.badge}</div>
          <div class="archetype-title" style="color:${esc(arch.color)}">${esc(arch.title)}</div>
          <p class="slide-subtitle" style="margin-bottom:18px;">${esc(arch.tagline)}</p>
          <div class="hero-chips" style="margin:0;">
            <span class="chip">↩️ ${fmtNum(ov.repliesSent)} Replies</span>
            <span class="chip">📢 ${fmtNum(ov.shoutCount)} ALL-CAPS</span>
            <span class="chip">❓ ${fmtNum(ov.questionCount)} Questions</span>
            <span class="chip">🔗 ${fmtNum(ov.linkCount)} Links</span>
          </div>
        </div>
      </div>`;
    });

    // 8b. Most Overall Reacts Leaderboard (Server Mode)
    if (isServer && data.reactionLeaderboard && data.reactionLeaderboard.length > 0) {
      slides.push(() => {
        const list = data.reactionLeaderboard;
        const medals = ['🥇', '🥈', '🥉'];
        const top3 = list.slice(0, 3);
        const rest = list.slice(3, 15);
        const renderEmojiChip = (em) =>
          !em
            ? ''
            : em.isCustom && em.url
            ? `<img src="${esc(em.url)}" alt="${esc(em.name)}" title="${esc(em.name)}" />`
            : `<span>${esc(em.name)}</span>`;

        return `<div class="story-slide">
          <div class="slide-kicker">REACTION LEADERBOARD</div>
          <h2 class="slide-title">🔥 Most Reacted Members</h2>
          <p class="slide-subtitle">The people who got the most overall reactions across the server. Click anyone to inspect their Wrapped!</p>
          <div class="react-podium">
            ${top3
              .map(
                (m, i) => `<div class="podium-card rank-${i + 1}" data-jump-member="${esc(m.id)}">
                  <div class="podium-medal">${medals[i]}</div>
                  <img class="podium-avatar" src="${esc(m.avatar)}" alt="" />
                  <div class="podium-name">${esc(m.displayName)}</div>
                  <div class="podium-count">${fmtNum(m.reactionsReceived)}</div>
                  <div class="podium-sub">
                    <span>${m.share}% of reacts • ${m.reactionsPerMsg}/msg</span>
                    ${m.topEmoji ? renderEmojiChip(m.topEmoji) : ''}
                  </div>
                </div>`
              )
              .join('')}
          </div>
          ${
            rest.length > 0
              ? `<div class="react-list-compact">
                  ${rest
                    .map(
                      (m) => `<div class="react-row" data-jump-member="${esc(m.id)}">
                        <div class="react-row-left">
                          <span class="rank-num">#${m.rank}</span>
                          <img src="${esc(m.avatar)}" alt="" />
                          <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.displayName)}</strong>
                        </div>
                        <div class="react-row-right">
                          ${m.topEmoji ? `<span class="rx-pill">${renderEmojiChip(m.topEmoji)}</span>` : ''}
                          <span style="color:var(--text-muted);font-size:0.75rem;">${m.reactionsPerMsg}/msg</span>
                          <strong style="color:var(--gold);min-width:62px;text-align:right;">${fmtNum(m.reactionsReceived)}</strong>
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>`;
      });
    }

    // 9. Emoji & Vocabulary Culture
    slides.push(() => `<div class="story-slide">
      <div class="slide-kicker">EMOJI & VOCABULARY</div>
      <h2 class="slide-title">How ${isServer ? 'the server' : 'you'} spoke this year.</h2>
      <p class="slide-subtitle">Top emojis (messages + reactions) and signature words & catchphrases.</p>
      <div class="culture-split">
        <div>
          <h4 style="margin-bottom:10px;font-size:0.82rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;">Top Emojis</h4>
          <div class="emoji-grid">
            ${data.culture.topEmojis
              .slice(0, 8)
              .map(
                (em) => `<div class="emoji-tile" title="${esc(em.name)}">
                  <div class="emoji-glyph">${em.isCustom && em.url ? `<img src="${esc(em.url)}" alt="${esc(em.name)}" />` : esc(em.name)}</div>
                  <div class="emoji-count">${fmtNum(em.count)}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>
        <div>
          <h4 style="margin-bottom:10px;font-size:0.82rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;">Signature Words</h4>
          <div class="word-cloud">
            ${data.culture.topWords
              .slice(0, 14)
              .map((w) => `<span class="word-pill">${esc(w.word)} <span>${fmtNum(w.count)}</span></span>`)
              .join('')}
          </div>
          ${
            data.culture.topPhrases.length > 0
              ? `<h4 style="margin:16px 0 8px;font-size:0.82rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;">Top Catchphrases</h4>
                 <div class="word-cloud">
                   ${data.culture.topPhrases
                     .slice(0, 6)
                     .map((p) => `<span class="word-pill" style="background:rgba(255,78,205,0.14);border-color:rgba(255,78,205,0.35);">"${esc(p.phrase)}" <span>${fmtNum(p.count)}</span></span>`)
                     .join('')}
                 </div>`
              : ''
          }
        </div>
      </div>
    </div>`);

    // 10. Hall of Fame & Dynamic Duos / Besties
    slides.push(() => {
      const socialHtml = isServer
        ? `<div class="duo-list">
            ${data.dynamicDuos
              .slice(0, 4)
              .map(
                (d) => `<div class="duo-card">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <div class="duo-avatars"><img src="${esc(d.a.avatar)}" alt="" /><img src="${esc(d.b.avatar)}" alt="" /></div>
                    <div style="min-width:0;">
                      <div style="font-weight:800;font-size:0.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(d.a.name)} & ${esc(d.b.name)}</div>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${fmtNum(d.replies)} replies • ${fmtNum(d.mentions)} mentions</div>
                    </div>
                  </div>
                  <strong style="color:var(--cyan);font-size:0.9rem;">${fmtNum(d.total)}</strong>
                </div>`
              )
              .join('')}
          </div>`
        : `<div class="duo-list">
            ${(data.besties || [])
              .slice(0, 4)
              .map(
                (b) => `<div class="duo-card" style="cursor:pointer;" data-jump-member="${esc(b.id)}">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img class="mini-avatar" style="width:32px;height:32px;" src="${esc(b.avatar)}" alt="" />
                    <div>
                      <div style="font-weight:800;font-size:0.88rem;">${esc(b.name)}</div>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${fmtNum(b.replies)} replies • ${fmtNum(b.mentions)} mentions</div>
                    </div>
                  </div>
                  <strong style="color:var(--pink);">${fmtNum(b.total)}</strong>
                </div>`
              )
              .join('')}
          </div>`;

      return `<div class="story-slide">
        <div class="slide-kicker">HALL OF FAME & CONNECTIONS</div>
        <h2 class="slide-title">${isServer ? 'Top Moments & Dynamic Duos' : 'Your Greatest Hits & Besties'}</h2>
        <div class="hof-list" style="margin-bottom:16px;">
          ${data.hallOfFame
            .slice(0, 2)
            .map(
              (m) => `<div class="hof-card">
                <div class="hof-header">
                  <div class="hof-author"><img src="${esc(m.authorAvatar)}" alt="" /><span>${esc(m.authorName)}</span></div>
                  <div class="hof-meta">#${esc(m.channelName)} • ${esc(m.dateLabel)}</div>
                </div>
                <div class="hof-content">${esc(m.content)}</div>
                <div class="hof-reactions">
                  ${m.reactions
                    .map((r) => `<span class="rx-pill">${r.isCustom && r.url ? `<img src="${esc(r.url)}" alt="" />` : esc(r.name)} ${r.count}</span>`)
                    .join('')}
                </div>
              </div>`
            )
            .join('')}
        </div>
        <h4 style="margin-bottom:8px;font-size:0.8rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;">${isServer ? 'Dynamic Duos' : 'Your Discord Besties'}</h4>
        ${socialHtml}
      </div>`;
    });

    // 11. Final Shareable Summary Card
    slides.push(() => {
      const topGif = data.gifs.gifOfTheYear;
      const topCh = data.topChannels[0];
      return `<div class="story-slide">
        <div class="slide-kicker">THAT'S A WRAP!</div>
        <div class="share-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.12em;color:var(--green);">DISCORD WRAPPED • ${esc(DATA.meta.rangeLabel)}</div>
              <h2 style="font-size:1.9rem;font-weight:900;margin-top:4px;">${esc(subjectName)}</h2>
              ${!isServer ? `<div style="color:var(--cyan);font-weight:700;margin-top:2px;">${data.archetype.badge} ${esc(data.archetype.title)} • Rank #${data.profile.rank}</div>` : ''}
            </div>
            <div class="badge-pill" style="font-size:0.82rem;">${act.chronotype.emoji} ${esc(act.chronotype.label)}</div>
          </div>

          <div class="share-grid">
            <div class="stat-card"><div class="stat-value" style="font-size:1.5rem;color:var(--green);">${fmtNum(ov.messageCount)}</div><div class="stat-label">Messages</div></div>
            <div class="stat-card"><div class="stat-value" style="font-size:1.5rem;color:var(--pink);">${fmtNum(ov.gifCount)}</div><div class="stat-label">GIFs Sent</div></div>
            <div class="stat-card"><div class="stat-value" style="font-size:1.5rem;color:var(--gold);">${fmtNum(ov.reactionsReceived)}</div><div class="stat-label">Reactions</div></div>
            <div class="stat-card"><div class="stat-value" style="font-size:1.5rem;color:var(--cyan);">${topCh ? '#' + esc(topCh.name) : '—'}</div><div class="stat-label">Top Channel</div></div>
          </div>

          <div style="font-size:0.88rem;color:var(--text-muted);line-height:1.5;">
            🎬 <strong>GIF of the Year:</strong> ${topGif ? `${esc(topGif.title)} (${fmtNum(topGif.count)}×)` : 'None'} &nbsp;•&nbsp;
            ⏰ <strong>Peak Hour:</strong> ${fmtHour(act.peakHour)} &nbsp;•&nbsp;
            🔥 <strong>Streak:</strong> ${ov.longestStreak} days
          </div>

          <div class="share-actions">
            <button class="btn-primary" id="btnCopyShareCard">📋 Copy Discord Summary</button>
            <button class="btn-secondary" id="btnOpenDashFinal">⊞ View Full Dashboard</button>
            <button class="btn-secondary" id="btnReplayStory">↺ Replay</button>
          </div>
        </div>
      </div>`;
    });

    return slides;
  }

  function renderStory() {
    const slides = buildSlides();
    if (state.slideIndex >= slides.length) state.slideIndex = slides.length - 1;
    if (state.slideIndex < 0) state.slideIndex = 0;

    storyProgress.innerHTML = slides
      .map(
        (_, i) =>
          `<div class="progress-seg ${i < state.slideIndex ? 'done' : ''} ${i === state.slideIndex ? 'active' : ''}" data-slide="${i}"></div>`
      )
      .join('');

    storySlideMount.innerHTML = slides[state.slideIndex]();
    storyPrev.disabled = state.slideIndex === 0;
    storyNext.disabled = state.slideIndex === slides.length - 1;
    storyCounter.textContent = `${state.slideIndex + 1} / ${slides.length}`;

    bindDynamicClicks(storySlideMount);
  }

  function renderDashboard() {
    const { isServer, data } = getActiveData();
    const ov = data.overview;
    const act = data.activity;
    const subjectName = isServer ? DATA.meta.guild.name : data.profile.displayName;

    dashboardView.innerHTML = `
      <div class="dash-section">
        <div class="dash-section-head">
          <div>
            <div class="slide-kicker" style="margin-bottom:4px;">${isServer ? 'SERVER OVERVIEW' : `PERSONAL WRAPPED • RANK #${data.profile.rank}`}</div>
            <h2>${esc(subjectName)} — ${esc(DATA.meta.rangeLabel)}</h2>
          </div>
          <button class="btn-primary" id="dashCopyBtn" style="padding:10px 18px;font-size:0.84rem;">📋 Copy Discord Summary</button>
        </div>
        <div class="stat-grid">
          <div class="stat-card"><div class="stat-value" style="color:var(--green);">${fmtNum(ov.messageCount)}</div><div class="stat-label">Total Messages</div></div>
          <div class="stat-card"><div class="stat-value" style="color:var(--cyan);">${fmtNum(ov.wordCount)}</div><div class="stat-label">Words (${ov.avgWordsPerMessage} avg/msg)</div></div>
          <div class="stat-card"><div class="stat-value" style="color:var(--pink);">${fmtNum(ov.gifCount)}</div><div class="stat-label">GIFs Sent (${fmtNum(data.gifs.uniqueGifs)} unique)</div></div>
          <div class="stat-card"><div class="stat-value" style="color:var(--gold);">${fmtNum(ov.reactionsReceived)}</div><div class="stat-label">Reactions Received</div></div>
          <div class="stat-card"><div class="stat-value" style="color:var(--purple);">${fmtNum(ov.activeDays)}</div><div class="stat-label">Active Days (${ov.longestStreak}-day streak)</div></div>
          <div class="stat-card"><div class="stat-value" style="color:#ff7a45;">${act.chronotype.emoji} ${fmtHour(act.peakHour)}</div><div class="stat-label">Peak Hour (${esc(act.chronotype.label)})</div></div>
        </div>
      </div>

      <div class="dash-section">
        <div class="dash-section-head">
          <div>
            <div class="slide-kicker" style="margin-bottom:4px;color:var(--pink);">SIGNATURE FEATURE</div>
            <h2>🎬 Most Used GIF by Month</h2>
          </div>
          <span style="font-size:0.82rem;color:var(--text-muted);">Click any month for runner-ups & details</span>
        </div>
        ${renderGifsByMonthGrid(data.gifs.byMonth, isServer)}
      </div>

      <div class="dash-two-col">
        <div class="dash-section">
          <div class="dash-section-head"><h2>📈 Monthly Activity</h2><span class="badge-pill">${act.peakMonth ? 'Peak: ' + esc(act.peakMonth.label) : ''}</span></div>
          ${renderMonthlyBars(act.monthly, act.peakMonth?.key)}
          ${renderHeatmap(act.heatmap)}
        </div>

        <div class="dash-section">
          <div class="dash-section-head"><h2>💬 Top Channels</h2></div>
          <div class="rank-list">
            ${data.topChannels
              .map((ch, i) => {
                const maxCh = Math.max(1, data.topChannels[0]?.count || 1);
                return `<div class="rank-row">
                  <div class="rank-row-top">
                    <div class="rank-name"><span class="rank-num">#${i + 1}</span><span>${ch.isThread ? '🧵' : '#'} ${esc(ch.name)}</span></div>
                    <div style="font-size:0.84rem;font-weight:700;">${fmtNum(ch.count)} <span style="color:var(--text-muted)">(${ch.share}%)</span></div>
                  </div>
                  <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${Math.round((ch.count / maxCh) * 100)}%"></div></div>
                </div>`;
              })
              .join('')}
          </div>
        </div>
      </div>

      ${
        isServer
          ? `<div class="dash-section">
              <div class="dash-section-head"><h2>🏆 Server Superlatives</h2><span style="font-size:0.8rem;color:var(--text-muted);">Click a winner to view their Personal Wrapped</span></div>
              <div class="awards-grid">
                ${data.superlatives
                  .map(
                    (a) => `<div class="award-card" data-jump-member="${esc(a.memberId)}">
                      <div class="award-top"><span class="award-emoji">${a.emoji}</span><span class="award-title">${esc(a.title)}</span></div>
                      <div class="award-winner"><img src="${esc(a.avatar)}" alt="" /><span class="award-winner-name">${esc(a.memberName)}</span></div>
                      <div class="award-stat">${esc(a.statLabel)}</div>
                      <div class="award-desc">${esc(a.description)}</div>
                    </div>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="dash-section">
              <div class="dash-section-head"><h2>👑 Top Members Leaderboard</h2><span style="font-size:0.8rem;color:var(--text-muted);">Click any member to inspect their Wrapped</span></div>
              <div style="overflow-x:auto;">
                <table class="leaderboard-table">
                  <thead>
                    <tr><th>#</th><th>Member</th><th>Archetype</th><th>Messages</th><th>GIFs</th><th>Reactions</th></tr>
                  </thead>
                  <tbody>
                    ${data.leaderboard
                      .map(
                        (m) => `<tr class="leaderboard-row" data-jump-member="${esc(m.id)}">
                          <td><strong>${m.rank}</strong></td>
                          <td><div style="display:flex;align-items:center;gap:8px;"><img class="mini-avatar" style="width:26px;height:26px;" src="${esc(m.avatar)}" alt="" /><strong>${esc(m.displayName)}</strong></div></td>
                          <td>${m.archetype.badge} ${esc(m.archetype.title)}</td>
                          <td>${fmtNum(m.messageCount)} <span style="color:var(--text-muted);font-size:0.76rem;">(${m.share}%)</span></td>
                          <td>${fmtNum(m.gifCount)}</td>
                          <td>${fmtNum(m.reactionsReceived)}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>

            ${
              data.reactionLeaderboard && data.reactionLeaderboard.length > 0
                ? `<div class="dash-section">
                    <div class="dash-section-head"><h2>🔥 Most Reacted Members</h2><span style="font-size:0.8rem;color:var(--text-muted);">Ranked by total overall reactions received</span></div>
                    <div style="overflow-x:auto;">
                      <table class="leaderboard-table">
                        <thead>
                          <tr><th>#</th><th>Member</th><th>Total Reacts</th><th>Share</th><th>Reacts / Msg</th><th>Top React Received</th></tr>
                        </thead>
                        <tbody>
                          ${data.reactionLeaderboard
                            .map(
                              (m) => `<tr class="leaderboard-row" data-jump-member="${esc(m.id)}">
                                <td><strong>${m.rank}</strong></td>
                                <td><div style="display:flex;align-items:center;gap:8px;"><img class="mini-avatar" style="width:26px;height:26px;" src="${esc(m.avatar)}" alt="" /><strong>${esc(m.displayName)}</strong></div></td>
                                <td><strong style="color:var(--gold);">${fmtNum(m.reactionsReceived)}</strong></td>
                                <td>${m.share}%</td>
                                <td>${m.reactionsPerMsg}</td>
                                <td>${m.topEmoji ? `<span class="rx-pill">${m.topEmoji.isCustom && m.topEmoji.url ? `<img src="${esc(m.topEmoji.url)}" alt="" />` : esc(m.topEmoji.name)} ${fmtNum(m.topEmoji.count)}</span>` : '—'}</td>
                              </tr>`
                            )
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                  </div>`
                : ''
            }`
          : `<div class="dash-section">
              <div class="archetype-spotlight">
                <div class="archetype-badge">${data.archetype.badge}</div>
                <div class="archetype-title" style="color:${esc(data.archetype.color)}">${esc(data.archetype.title)}</div>
                <p class="slide-subtitle" style="margin-bottom:0;">${esc(data.archetype.tagline)}</p>
              </div>
            </div>`
      }

      <div class="dash-two-col">
        <div class="dash-section">
          <div class="dash-section-head"><h2>✨ Emojis & Vocabulary</h2></div>
          <div class="emoji-grid" style="margin-bottom:16px;">
            ${data.culture.topEmojis
              .slice(0, 8)
              .map(
                (em) => `<div class="emoji-tile">
                  <div class="emoji-glyph">${em.isCustom && em.url ? `<img src="${esc(em.url)}" alt="${esc(em.name)}" />` : esc(em.name)}</div>
                  <div class="emoji-count">${fmtNum(em.count)}</div>
                </div>`
              )
              .join('')}
          </div>
          <div class="word-cloud">
            ${data.culture.topWords.slice(0, 16).map((w) => `<span class="word-pill">${esc(w.word)} <span>${fmtNum(w.count)}</span></span>`).join('')}
          </div>
        </div>

        <div class="dash-section">
          <div class="dash-section-head"><h2>🌟 Hall of Fame</h2></div>
          <div class="hof-list">
            ${data.hallOfFame
              .slice(0, 4)
              .map(
                (m) => `<div class="hof-card">
                  <div class="hof-header">
                    <div class="hof-author"><img src="${esc(m.authorAvatar)}" alt="" /><span>${esc(m.authorName)}</span></div>
                    <div class="hof-meta">#${esc(m.channelName)} • ${esc(m.dateLabel)}</div>
                  </div>
                  <div class="hof-content">${esc(m.content)}</div>
                  <div class="hof-reactions">
                    ${m.reactions.map((r) => `<span class="rx-pill">${r.isCustom && r.url ? `<img src="${esc(r.url)}" alt="" />` : esc(r.name)} ${r.count}</span>`).join('')}
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    bindDynamicClicks(dashboardView);
  }

  function bindDynamicClicks(root) {
    const { data } = getActiveData();

    root.querySelectorAll('[data-month-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-month-idx'));
        openMonthGifModal(data.gifs.byMonth[idx]);
      });
    });

    root.querySelectorAll('[data-jump-member]').forEach((el) => {
      el.addEventListener('click', () => {
        const uid = el.getAttribute('data-jump-member');
        if (uid && DATA.members[uid]) {
          selectScope(uid);
          showToast(`Viewing ${DATA.members[uid].profile.displayName}'s Wrapped!`);
        }
      });
    });

    const startBtn = root.querySelector('#btnStartStory');
    if (startBtn) startBtn.addEventListener('click', () => goSlide(1));

    const jumpDash = root.querySelector('#btnJumpDash') || root.querySelector('#btnOpenDashFinal');
    if (jumpDash) jumpDash.addEventListener('click', () => setMode('dashboard'));

    const replayBtn = root.querySelector('#btnReplayStory');
    if (replayBtn) replayBtn.addEventListener('click', () => goSlide(0));

    const copyBtn = root.querySelector('#btnCopyShareCard') || root.querySelector('#dashCopyBtn');
    if (copyBtn) copyBtn.addEventListener('click', copyDiscordMarkdown);
  }

  function copyDiscordMarkdown() {
    const { isServer, data } = getActiveData();
    const ov = data.overview;
    const act = data.activity;
    const name = isServer ? DATA.meta.guild.name : data.profile.displayName;
    const topCh = data.topChannels[0] ? `#${data.topChannels[0].name} (${fmtNum(data.topChannels[0].count)})` : 'N/A';
    const goty = data.gifs.gifOfTheYear
      ? `${data.gifs.gifOfTheYear.title} (${fmtNum(data.gifs.gifOfTheYear.count)}×)`
      : 'None';

    const lines = [
      `✨ **Discord Wrapped (${DATA.meta.rangeLabel}) — ${name}** ✨`,
      isServer
        ? `🌐 **Server Totals:** ${fmtNum(ov.messageCount)} msgs • ${fmtNum(ov.wordCount)} words • ${fmtNum(ov.gifCount)} GIFs • ${fmtNum(ov.reactionsReceived)} reactions`
        : `${data.archetype.badge} **Archetype:** ${data.archetype.title} (Rank #${data.profile.rank} • Top ${data.profile.topPercent}%)`,
      !isServer
        ? `📊 **Stats:** ${fmtNum(ov.messageCount)} msgs • ${fmtNum(ov.wordCount)} words • ${fmtNum(ov.gifCount)} GIFs • ${fmtNum(ov.reactionsReceived)} reactions`
        : null,
      `💬 **Top Channel:** ${topCh}`,
      `⏰ **Peak Hour:** ${fmtHour(act.peakHour)} (${act.chronotype.emoji} ${act.chronotype.label})`,
      `🎬 **GIF of the Year:** ${goty}`,
      `🔥 **Longest Streak:** ${ov.longestStreak} days`,
    ].filter(Boolean);

    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Copied Discord Wrapped summary to clipboard!'),
        () => showToast('Could not copy automatically.')
      );
    } else {
      showToast('Clipboard unavailable in this browser context.');
    }
  }

  function goSlide(idx) {
    state.slideIndex = idx;
    renderStory();
  }

  function setMode(mode) {
    state.mode = mode;
    btnModeStory.classList.toggle('active', mode === 'story');
    btnModeDashboard.classList.toggle('active', mode === 'dashboard');
    storyView.classList.toggle('hidden', mode !== 'story');
    dashboardView.classList.toggle('hidden', mode !== 'dashboard');
    if (mode === 'story') renderStory();
    else renderDashboard();
  }

  function selectScope(scope) {
    state.scope = scope;
    state.slideIndex = 0;
    pickerDropdown.classList.add('hidden');
    pickerTrigger.setAttribute('aria-expanded', 'false');

    if (scope === 'server') {
      pickerAvatar.innerHTML = '🌐';
      pickerLabel.textContent = 'Entire Server';
    } else {
      const m = DATA.members[scope];
      if (m) {
        pickerAvatar.innerHTML = `<img src="${esc(m.profile.avatar)}" alt="" />`;
        pickerLabel.textContent = m.profile.displayName;
      }
    }

    renderPickerList(pickerSearch.value);
    if (state.mode === 'story') renderStory();
    else renderDashboard();
  }

  function renderPickerList(filter = '') {
    const q = filter.trim().toLowerCase();
    const items = [];

    if (!q || 'entire server'.includes(q) || DATA.meta.guild.name.toLowerCase().includes(q)) {
      items.push(`<button class="picker-item ${state.scope === 'server' ? 'selected' : ''}" data-scope="server">
        <span class="picker-avatar-wrap">🌐</span>
        <div class="picker-item-meta">
          <div class="picker-item-name">Entire Server</div>
          <div class="picker-item-sub">${esc(DATA.meta.guild.name)} • ${fmtNum(DATA.server.overview.messageCount)} msgs</div>
        </div>
      </button>`);
    }

    for (const m of DATA.memberIndex) {
      if (q && !m.displayName.toLowerCase().includes(q) && !m.username.toLowerCase().includes(q)) {
        continue;
      }
      items.push(`<button class="picker-item ${state.scope === m.id ? 'selected' : ''}" data-scope="${esc(m.id)}">
        <img src="${esc(m.avatar)}" alt="" />
        <div class="picker-item-meta">
          <div class="picker-item-name">${esc(m.displayName)}</div>
          <div class="picker-item-sub">#${m.rank} • ${fmtNum(m.messageCount)} msgs • ${m.archetypeBadge}</div>
        </div>
      </button>`);
    }

    pickerList.innerHTML = items.join('') || `<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:0.82rem;">No members match "${esc(filter)}"</div>`;
    pickerList.querySelectorAll('[data-scope]').forEach((btn) => {
      btn.addEventListener('click', () => selectScope(btn.getAttribute('data-scope')));
    });
  }

  // Init
  $('rangeBadge').textContent = DATA.meta.rangeLabel;
  if (DATA.meta.isDemo) $('demoBadge').classList.remove('hidden');

  renderPickerList();
  renderStory();

  // Event Listeners
  btnModeStory.addEventListener('click', () => setMode('story'));
  btnModeDashboard.addEventListener('click', () => setMode('dashboard'));
  $('brandHome').addEventListener('click', () => {
    setMode('story');
    goSlide(0);
  });
  $('btnCopySummary').addEventListener('click', copyDiscordMarkdown);

  storyPrev.addEventListener('click', () => goSlide(state.slideIndex - 1));
  storyNext.addEventListener('click', () => goSlide(state.slideIndex + 1));
  storyProgress.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-slide]');
    if (seg) goSlide(Number(seg.getAttribute('data-slide')));
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!gifModal.classList.contains('hidden')) {
      if (e.key === 'Escape') gifModal.classList.add('hidden');
      return;
    }
    if (state.mode !== 'story') return;
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      goSlide(state.slideIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goSlide(state.slideIndex - 1);
    }
  });

  pickerTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = pickerDropdown.classList.toggle('hidden');
    pickerTrigger.setAttribute('aria-expanded', String(!isHidden));
    if (!isHidden) {
      pickerSearch.focus();
    }
  });

  pickerSearch.addEventListener('input', () => renderPickerList(pickerSearch.value));

  document.addEventListener('click', (e) => {
    if (!pickerDropdown.classList.contains('hidden') && !e.target.closest('#memberPicker')) {
      pickerDropdown.classList.add('hidden');
      pickerTrigger.setAttribute('aria-expanded', 'false');
    }
  });

  gifModalClose.addEventListener('click', () => gifModal.classList.add('hidden'));
  gifModal.addEventListener('click', (e) => {
    if (e.target === gifModal) gifModal.classList.add('hidden');
  });
})();
