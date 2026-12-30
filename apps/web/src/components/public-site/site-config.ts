// Written as the full expression so that Next can put the value into the browser bundle.
const configuredAddress = (process.env.NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL ?? '').trim();

/** Only a path on this site ("/...") or a secure address ("https://...") counts. Anything else is treated as empty. */
function isAllowedAddress(address: string): boolean {
  if (address.startsWith('https://')) return true;
  // Browsers read "//host" and "/\host" as another website.
  return address.startsWith('/') && !address.startsWith('//') && !address.startsWith('/\\');
}

/** The one setting for the walkthrough video: NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL. While it is empty the homepage hides the whole section. */
export const walkthrough: { src: string; poster: string; captions: string } = {
  src: isAllowedAddress(configuredAddress) ? configuredAddress : '',
  // These two files arrive in a later phase, together with the video.
  poster: '/images/walkthrough-poster.webp',
  captions: '/videos/walkthrough.en.vtt',
};
