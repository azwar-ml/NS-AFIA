'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { formatPrice, planFeatures, plans, type Plan } from './plans';
import { StatusLabel } from './status-label';

const billingPeriods = ['Monthly', 'Annual'] as const;
type BillingPeriod = (typeof billingPeriods)[number];

const featureStatus = new Map(planFeatures.map(({ name, status }) => [name, status]));

function shownPrice(plan: Plan, billing: BillingPeriod) {
  if (plan.price === null) return formatPrice(null);
  // There is no annual discount: a year is twelve proposed months.
  return formatPrice(plan.price * (billing === 'Annual' ? 12 : 1));
}

function periodText(plan: Plan, billing: BillingPeriod) {
  if (plan.price === null) return 'Talk to us about pricing';
  if (plan.price === 0) return 'No payment needed';
  return billing === 'Annual' ? 'per year' : 'per month';
}

type PricingProps = {
  /** Heading level of the plan names. Pass 3 when the page section already has an h2. */
  headingLevel?: 2 | 3;
  /** Show the full feature comparison table under the plan cards. */
  comparison?: boolean;
};

export function Pricing({ headingLevel = 2, comparison = true }: PricingProps) {
  const [billing, setBilling] = useState<BillingPeriod>('Monthly');
  const groupName = useId();
  const compareTitleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <>
      <fieldset className="pricing-billing">
        <legend className="sr-only">Billing period</legend>
        <div className="pricing-switch">
          {billingPeriods.map((period) => (
            <label className="pricing-switch-option" key={period}>
              <input
                type="radio"
                name={groupName}
                value={period}
                checked={billing === period}
                onChange={() => setBilling(period)}
              />
              <span>{period}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="pricing-grid">
        {plans.map((plan, index) => {
          const previousPlan = index > 0 ? plans[index - 1] : undefined;
          return (
            <article className={plan.highlight ? 'plan-card is-highlight' : 'plan-card'} key={plan.name}>
              <div className="plan-labels">
                {plan.status === 'Available' ? (
                  <StatusLabel status="Available" />
                ) : (
                  <span className="plan-provisional">Provisional</span>
                )}
                {plan.highlight && <span className="plan-tag">Start here</span>}
              </div>
              <Heading className="plan-name">{plan.name}</Heading>
              <p className="plan-price">
                <span className="plan-price-value">{shownPrice(plan, billing)}</span>{' '}
                <span className="plan-price-period">{periodText(plan, billing)}</span>
              </p>
              <p className="plan-description">{plan.description}</p>
              <div className="plan-features">
                {previousPlan && <p className="plan-features-lead">Everything in {previousPlan.name}, plus:</p>}
                <ul>
                  {plan.features.map((feature) => {
                    const status = featureStatus.get(feature);
                    return (
                      <li key={feature}>
                        <Check size={16} aria-hidden="true" />
                        <span>
                          {feature} {status && <StatusLabel status={status} />}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <Link
                className={plan.highlight ? 'site-button plan-action' : 'site-button plan-action plan-action-outline'}
                href={plan.href}
              >
                {plan.action}
              </Link>
            </article>
          );
        })}
      </div>

      {comparison && (
        <div className="pricing-compare">
          <Heading className="pricing-compare-title" id={compareTitleId}>
            Compare plans
          </Heading>
          {/* Wide tables scroll inside this region, so it must be reachable by keyboard. */}
          <div className="pricing-table-wrap" role="region" aria-label="Plan comparison" tabIndex={0}>
            <table className="pricing-table" aria-labelledby={compareTitleId}>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {planFeatures.map((feature) => (
                  <tr key={feature.name}>
                    <th scope="row">
                      <span className="pricing-feature">
                        {feature.name} <StatusLabel status={feature.status} />
                      </span>
                    </th>
                    {plans.map((plan) => {
                      const included = feature.plans.includes(plan.name);
                      return (
                        <td key={plan.name}>
                          {included ? (
                            <Check className="pricing-yes" size={18} aria-hidden="true" />
                          ) : (
                            <Minus className="pricing-no" size={18} aria-hidden="true" />
                          )}
                          <span className="sr-only">{included ? 'Included' : 'Not included'}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="pricing-note">
        Paid plans are proposals and cannot be bought yet. Annual figures are twelve times the proposed monthly price.
        Features and prices may change.
      </p>
    </>
  );
}
