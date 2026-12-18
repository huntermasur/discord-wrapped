const URL_REGEX = /https?:\/\/[^\s<>()]+/gi;

function titleFromSlug(slug) {
  if (!slug) return 'Reaction GIF';
  const cleaned = decodeURIComponent(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\bgif\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Reaction GIF';
  return cleaned
    .split(' ')
    .slice(0, 7)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function canonicalizeGifUrl(rawUrl) {
  if (!rawUrl) return null;
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = u.hostname.toLowerCase();
  const pathname = u.pathname;

  // Tenor page URL: https://tenor.com/view/some-gif-slug-12345678
  if (host.includes('tenor.com')) {
    const viewMatch = pathname.match(/\/view\/(.+?)-(\d+)\/?$/i);
    if (viewMatch) {
      return {
        key: `tenor:${viewMatch[2]}`,
        title: titleFromSlug(viewMatch[1]),
        provider: 'Tenor',
      };
    }
    const shortMatch = pathname.match(/\/([A-Za-z0-9_-]{6,})\.gif/i);
    if (shortMatch) {
      return {
        key: `tenor-media:${shortMatch[1]}`,
        title: 'Tenor GIF',
        provider: 'Tenor',
      };
    }
    // media.tenor.com/<id>/<slug>.gif or .mp4
    const mediaMatch = pathname.match(/^\/([^/]+)\/([^/]+)\.(gif|mp4|webm)/i);
    if (mediaMatch) {
      return {
        key: `tenor-media:${mediaMatch[1]}`,
        title: titleFromSlug(mediaMatch[2]),
        provider: 'Tenor',
      };
    }
    return {
      key: `tenor:${pathname.toLowerCase()}`,
      title: 'Tenor GIF',
      provider: 'Tenor',
    };
  }

  // Giphy URLs
  if (host.includes('giphy.com')) {
    // giphy.com/gifs/slug-ID or giphy.com/gifs/ID
    const pageMatch = pathname.match(/\/gifs\/(?:(.+?)-)?([A-Za-z0-9]+)\/?$/i);
    if (pageMatch) {
      return {
        key: `giphy:${pageMatch[2]}`,
        title: pageMatch[1] ? titleFromSlug(pageMatch[1]) : 'Giphy GIF',
        provider: 'Giphy',
      };
    }
    // media.giphy.com/media/.../ID/giphy.gif
    const mediaMatch = pathname.match(/\/media\/(?:v\d\.[^/]+\/)?([A-Za-z0-9]+)\//i);
    if (mediaMatch) {
      return {
        key: `giphy:${mediaMatch[1]}`,
        title: 'Giphy GIF',
        provider: 'Giphy',
      };
    }
    return {
      key: `giphy:${pathname.toLowerCase()}`,
      title: 'Giphy GIF',
      provider: 'Giphy',
    };
  }

  // Klipy / RedGIFs / Imgur .gifv / direct .gif
  if (host.includes('klipy.com') || /\.(gif|gifv)$/i.test(pathname)) {
    const filePart = pathname.split('/').pop() || '';
    const stem = filePart.replace(/\.(gif|gifv)$/i, '');
    return {
      key: `url:${host}${pathname.toLowerCase()}`,
      title: titleFromSlug(stem),
      provider: host.replace(/^www\./, ''),
    };
  }

  return null;
}

/**
 * Extracts all unique GIFs used in a Discord message.
 * Returns an array of { key, title, provider, pageUrl, mediaUrl, videoUrl, previewUrl, isAttachment }.
 */
export function extractGifsFromMessage(msg) {
  const found = new Map();

  // 1. Check embeds (Tenor/Giphy/Discord picker produces embed.type === 'gifv')
  for (const embed of msg.embeds || []) {
    const isGifv = embed.type === 'gifv';
    const candidateUrl = embed.url || embed.image?.url || embed.video?.url || '';
    const canon = canonicalizeGifUrl(candidateUrl);

    if (isGifv || canon) {
      const key = canon?.key || `embed:${candidateUrl.split('?')[0].toLowerCase()}`;
      const videoUrl = embed.video?.url || embed.video?.proxy_url || '';
      const imageUrl = embed.image?.url || embed.image?.proxy_url || '';
      const thumbUrl = embed.thumbnail?.url || embed.thumbnail?.proxy_url || '';
      const mediaUrl =
        imageUrl ||
        (/\.gif(\?|$)/i.test(candidateUrl) ? candidateUrl : '') ||
        thumbUrl;

      found.set(key, {
        key,
        title: embed.title || canon?.title || 'GIF',
        provider: embed.provider || canon?.provider || 'GIF',
        pageUrl: embed.url || candidateUrl,
        videoUrl,
        mediaUrl,
        previewUrl: thumbUrl || imageUrl,
        isAttachment: false,
      });
    }
  }

  // 2. Check uploaded GIF attachments
  for (const att of msg.attachments || []) {
    const isGif =
      (att.content_type && att.content_type.toLowerCase().includes('gif')) ||
      /\.gif$/i.test(att.filename || '');
    if (!isGif) continue;

    const cleanName = (att.filename || 'uploaded.gif').toLowerCase();
    const key = `upload:${cleanName}:${att.size || 0}`;
    if (!found.has(key)) {
      found.set(key, {
        key,
        title: titleFromSlug(cleanName.replace(/\.gif$/i, '')),
        provider: 'Discord Upload',
        pageUrl: att.url || att.proxy_url || '',
        videoUrl: '',
        mediaUrl: att.url || att.proxy_url || '',
        previewUrl: att.proxy_url || att.url || '',
        isAttachment: true,
      });
    }
  }

  // 3. Fallback: scan message content for GIF links not already captured via embeds
  if (msg.content) {
    const urls = msg.content.match(URL_REGEX) || [];
    for (const rawUrl of urls) {
      const cleanedUrl = rawUrl.replace(/[.,!?;:'"]+$/, '');
      const canon = canonicalizeGifUrl(cleanedUrl);
      if (!canon) continue;
      if (!found.has(canon.key)) {
        const directImg = /\.gif(\?|$)/i.test(cleanedUrl) ? cleanedUrl : '';
        found.set(canon.key, {
          key: canon.key,
          title: canon.title,
          provider: canon.provider,
          pageUrl: cleanedUrl,
          videoUrl: '',
          mediaUrl: directImg,
          previewUrl: directImg,
          isAttachment: false,
        });
      }
    }
  }

  return Array.from(found.values());
}
