import type { Metadata } from 'next'
import React from 'react'

import { LeadForm } from '@/components/LeadForm'
import { SITE } from '@/content/site'

export const metadata: Metadata = {
  title: SITE.sell.title,
  description: 'Залиште заявку, і ми зателефонуємо, щоб домовитись про продаж вашого авто.',
}

export default function SellPage() {
  return (
    <div className="container section sell">
      <h1>{SITE.sell.title}</h1>
      {SITE.sell.intro ? <p className="sell__intro">{SITE.sell.intro}</p> : null}
      {SITE.sell.steps ? (
        <ol className="sell__steps">
          {SITE.sell.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      ) : null}
      <div className="sell__form">
        <h2>Залишити заявку</h2>
        <LeadForm type="sell" turnstileSiteKey={process.env.TURNSTILE_SITE_KEY} />
      </div>
    </div>
  )
}
