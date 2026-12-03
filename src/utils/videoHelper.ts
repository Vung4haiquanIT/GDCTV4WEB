export interface ParsedVideoInfo {
  type: 'youtube' | 'drive' | 'vimeo' | 'direct';
  cleanUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

export function parseVideoUrl(rawUrl: string = ''): ParsedVideoInfo {
  const url = (rawUrl || '').trim();
  if (!url) {
    return { type: 'direct', cleanUrl: '', embedUrl: '', thumbnailUrl: '' };
  }

  const youtubeMatch = url.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/i
  );
  if (youtubeMatch && youtubeMatch[1]) {
    const id = youtubeMatch[1];
    return {
      type: 'youtube',
      cleanUrl: url,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
      thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    };
  }

  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/([a-zA-Z0-9_-]+)|open\?id=([a-zA-Z0-9_-]+))/i);
  if (driveMatch) {
    const id = driveMatch[1] || driveMatch[2];
    return {
      type: 'drive',
      cleanUrl: url,
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      thumbnailUrl: '',
    };
  }

  const vimeoMatch = url.match(
    /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)/i
  );
  if (vimeoMatch && vimeoMatch[3]) {
    const id = vimeoMatch[3];
    return {
      type: 'vimeo',
      cleanUrl: url,
      embedUrl: `https://player.vimeo.com/video/${id}`,
      thumbnailUrl: '',
    };
  }

  return {
    type: 'direct',
    cleanUrl: url,
    embedUrl: url,
    thumbnailUrl: '',
  };
}
