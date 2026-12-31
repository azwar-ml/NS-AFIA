import 'server-only';

import { compileSafeMdx, type SafeMdxInput } from '@/lib/research/safe-mdx';
import { articleComponents } from './mdx-components';

/** Checks, compiles and renders one research text on the server. An unsafe text stops the build. */
export async function ArticleBody({ leadFirst = false, ...input }: SafeMdxInput & { /** Shows the first paragraph larger. */ leadFirst?: boolean }) {
  const Content = await compileSafeMdx(input);
  return (
    <div className={leadFirst ? 'ra-prose has-lead' : 'ra-prose'}>
      <Content components={articleComponents} />
    </div>
  );
}
