export const plans = [
  {name:'Free',price:0,description:'Explore the platform and available market research.',features:['Basic market exploration','Stored company data','Illustrative valuation tools'],action:'Create an account',href:'/register'},
  {name:'Investor',price:1999,description:'Proposed tier for individual investors.',features:['Advanced company research','Multiple portfolios','Personalized alerts'],action:'Join early access',href:'/contact?type=Investor'},
  {name:'Professional',price:5999,description:'Proposed tier for professional research.',features:['Portfolio risk analytics','Backtesting','Advanced reports'],action:'Join early access',href:'/contact?type=Professional'},
  {name:'Enterprise',price:null,description:'Planned institutional research workspaces.',features:['Team management','Integration support','Custom research workflows'],action:'Talk to us',href:'/contact?type=Enterprise'},
];

export function formatPrice(price: number | null) {
  return price === null ? 'Custom' : new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(price);
}
