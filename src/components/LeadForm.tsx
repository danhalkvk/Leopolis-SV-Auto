'use client'

import Script from 'next/script'
import React, { useActionState } from 'react'

import { submitLead, type LeadState } from '@/app/(frontend)/actions'

type Props = {
  type: 'question' | 'sell'
  carId?: number
  /** Публічний ключ Turnstile; без нього віджет не показується (розробка). */
  turnstileSiteKey?: string
}

const idle: LeadState = { status: 'idle' }

/** Форма заявки: «питання щодо авто» або «продати авто». Працює і без JS (серверна дія), помилки показує біля полів. */
export function LeadForm({ type, carId, turnstileSiteKey }: Props) {
  const [state, action, pending] = useActionState(submitLead, idle)
  const errors = state.status === 'error' ? (state.errors ?? {}) : {}

  if (state.status === 'ok') {
    return (
      <p className="form-ok" role="status">
        Дякуємо! Заявку отримано, ми зателефонуємо найближчим часом.
      </p>
    )
  }

  const field = (name: keyof typeof errors, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} aria-invalid={errors[name] ? true : undefined} aria-describedby={errors[name] ? `err-${name}` : undefined} {...props} />
      {errors[name] ? (
        <small id={`err-${name}`} className="field__error">
          {errors[name]}
        </small>
      ) : null}
    </label>
  )

  return (
    <form action={action} className="lead-form" noValidate>
      <input type="hidden" name="type" value={type} />
      {carId ? <input type="hidden" name="carId" value={carId} /> : null}
      {/* Приманка для ботів: людина це поле не бачить. */}
      <div className="hp" aria-hidden="true">
        <label>
          Не заповнюйте це поле
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {field('name', 'Імʼя', { required: true, autoComplete: 'name', maxLength: 80 })}
      {field('phone', 'Телефон', { required: true, type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '050 123 45 67' })}

      {type === 'sell' ? (
        <>
          <div className="range">
            {field('brand', 'Марка', { required: true, maxLength: 60 })}
            {field('model', 'Модель', { required: true, maxLength: 60 })}
          </div>
          <div className="range range--3">
            {field('year', 'Рік', { inputMode: 'numeric', maxLength: 4 })}
            {field('mileageKm', 'Пробіг, км', { inputMode: 'numeric' })}
            {field('priceUsd', 'Бажана ціна, $', { inputMode: 'numeric' })}
          </div>
        </>
      ) : null}

      <label className="field">
        <span>{type === 'sell' ? 'Коротко про авто (стан, комплектація)' : 'Повідомлення'}</span>
        <textarea name="message" rows={4} maxLength={2000} aria-invalid={errors.message ? true : undefined} aria-describedby={errors.message ? 'err-message' : undefined} />
        {errors.message ? (
          <small id="err-message" className="field__error">
            {errors.message}
          </small>
        ) : null}
      </label>

      {turnstileSiteKey ? (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />
          <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
        </>
      ) : null}

      {state.status === 'error' && state.message ? (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      ) : null}

      <button type="submit" className="btn btn--red" disabled={pending}>
        {pending ? 'Надсилаємо…' : type === 'sell' ? 'Надіслати заявку' : 'Надіслати'}
      </button>
      <p className="muted form-note">Надсилаючи форму, ви погоджуєтесь на обробку ваших контактних даних для звʼязку з вами.</p>
    </form>
  )
}
