'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import {  CreditCard, Smartphone, Building2 } from 'lucide-react'
import { toast } from 'sonner'

interface PaystackCheckoutButtonProps {
  orderId: string
  email: string
  amount: number // In GHS (cedis)
  onSuccess?: (reference: string) => void
  onClose?: () => void
  disabled?: boolean
  className?: string
  children?: React.ReactNode
}

export function PaystackCheckoutButton({
  orderId,
  amount,
  disabled = false,
  className = '',
  children,
}: PaystackCheckoutButtonProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handlePayment = async () => {
    if (isLoading) return
    setIsLoading(true)
    try {
      const response = await fetch('/api/payments/initialize', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to start payment')
      const url = new URL(data.authorizationUrl)
      if (url.protocol !== 'https:' || url.hostname !== 'checkout.paystack.com') throw new Error('Invalid checkout URL')
      window.location.assign(url.href)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start payment')
      setIsLoading(false)
    }
  }

  return (
    <Button
      onClick={handlePayment}
      disabled={disabled || isLoading}
      className={`w-full ${className}`}
    >
      {isLoading ? (
        <>
          <LoadingMarker />
          Processing...
        </>
      ) : children ? (
        children
      ) : (
        <>
          <CreditCard className="w-4 h-4 mr-2" />
          Pay GHS {amount.toFixed(2)}
        </>
      )}
    </Button>
  )
}

// Alternative: Inline Paystack popup (if you prefer not redirecting)
interface PaystackInlineCheckoutProps {
  orderId: string
  email: string
  amount: number
  reference: string
  onSuccess?: (reference: string) => void
  onClose?: () => void
}

export function PaystackInlineCheckout(props: PaystackInlineCheckoutProps) {
  return <PaystackCheckoutButton orderId={props.orderId} email={props.email} amount={props.amount} />
}

// Payment method selector component
interface PaymentMethodSelectorProps {
  selectedMethod: string
  onMethodChange: (method: string) => void
}

export function PaymentMethodSelector({ selectedMethod, onMethodChange }: PaymentMethodSelectorProps) {
  const methods = [
    {
      id: 'mobile_money',
      name: 'Mobile Money',
      description: 'Pay with MTN, Telecel, or AirtelTigo',
      icon: Smartphone,
    },
    {
      id: 'card',
      name: 'Card Payment',
      description: 'Visa, Mastercard, Verve',
      icon: CreditCard,
    },
    {
      id: 'bank_transfer',
      name: 'Bank Transfer',
      description: 'Pay via bank transfer',
      icon: Building2,
    },
  ]

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-gray-700">Payment Method</label>
      <div className="grid grid-cols-1 gap-3">
        {methods.map((method) => (
          <button
            key={method.id}
            type="button"
            onClick={() => onMethodChange(method.id)}
            className={`flex items-center p-4 border rounded-lg transition-all ${
              selectedMethod === method.id
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <method.icon className={`w-6 h-6 mr-3 ${
              selectedMethod === method.id ? 'text-blue-600' : 'text-gray-400'
            }`} />
            <div className="text-left">
              <div className={`font-medium ${
                selectedMethod === method.id ? 'text-blue-900' : 'text-gray-900'
              }`}>
                {method.name}
              </div>
              <div className="text-sm text-gray-500">{method.description}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
