import Image from 'next/image';
import { AppProviders } from '@/components/app-providers';
import { Brand } from '@/components/public-site/brand';
import { siteFont } from '@/components/public-site/font';
import '@/styles/public-site.css';
import '@/styles/account.css';

export const metadata={robots:{index:false,follow:false}};
export default function AuthLayout({children}:{children:React.ReactNode}) {
 return <AppProviders><main className={`auth-shell public-site ${siteFont.variable}`}>
  <div className="account-frame"><Brand/><div className="account-content">{children}</div></div>
  <aside className="account-aside"><Image fill src="/images/psx-research.webp" alt="" sizes="(max-width:768px) 1px, 50vw"/><div><span className="section-label">PAKISTAN EQUITY RESEARCH</span><p>See the evidence.<br/>Know the assumptions.</p></div></aside>
 </main></AppProviders>;
}
