import React, { useState, useEffect } from 'react';
import axios from 'axios';

import { CurrencyContext } from './currencyData';

export const CurrencyProvider = ({ children }) => {
  const BASE_CURRENCY = 'PKR';
  const [selection, setSelection] = useState({ code: BASE_CURRENCY, revision: 0 });
  const [result, setResult] = useState(null);
  const selectedCurrency = selection.code;

  // All currencies list
  const allCurrencies = [
    'PKR', 'USD', 'EUR', 'GBP', 'INR', 'AED', 'SAR', 'CAD', 'AUD', 'JPY', 
    'CNY', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AWG', 'AZN', 'BAM', 
    'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL', 'BSD', 
    'BTN', 'BWP', 'BYN', 'BZD', 'CDF', 'CHF', 'CLP', 'COP', 'CRC', 'CUP', 
    'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'FJD', 
    'FKP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 
    'HRK', 'HTG', 'HUF', 'IDR', 'ILS', 'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 
    'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 
    'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 
    'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 
    'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 
    'PLN', 'PYG', 'QAR', 'RON', 'RSD', 'RUB', 'RWF', 'SBD', 'SCR', 'SDG', 
    'SEK', 'SGD', 'SHP', 'SLL', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 
    'SZL', 'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 
    'UAH', 'UGX', 'UYU', 'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 
    'XOF', 'XPF', 'YER', 'ZAR', 'ZMW', 'ZWL'
  ];

  const setSelectedCurrency = (code) => {
    setSelection(previous => ({ code, revision: previous.revision + 1 }));
  };

  useEffect(() => {
    if (selectedCurrency === 'PKR') return;
    const controller = new AbortController();
    let active = true;

    axios.get('https://api.exchangerate-api.com/v4/latest/PKR', {
      signal: controller.signal,
      timeout: 10000
    }).then(response => {
      if (!active) return;
      const rate = response.data?.rates?.[selectedCurrency];
      if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
        throw new Error('Exchange rate unavailable');
      }
      setResult({ revision: selection.revision, rate, updated: new Date().toLocaleString() });
    }).catch(() => {
      if (active) setResult({ revision: selection.revision, rate: null, updated: null });
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedCurrency, selection.revision]);

  const current = result?.revision === selection.revision ? result : null;
  const loading = selectedCurrency !== BASE_CURRENCY && !current;
  const displayCurrency = selectedCurrency !== BASE_CURRENCY && current?.rate ? selectedCurrency : BASE_CURRENCY;
  const lastUpdate = displayCurrency !== BASE_CURRENCY ? current?.updated : null;
  const currencyNotice = loading
    ? `Loading exchange rate for ${selectedCurrency}. Showing PKR until it is available.`
    : selectedCurrency !== BASE_CURRENCY && displayCurrency === BASE_CURRENCY
      ? `Exchange rate for ${selectedCurrency} is unavailable. Amounts are shown in PKR; select a currency again to retry.`
      : '';
  const convertAmount = amountInPKR => Number(amountInPKR) *
    (displayCurrency === BASE_CURRENCY ? 1 : current.rate);

  return (
    <CurrencyContext.Provider value={{
      selectedCurrency,
      setSelectedCurrency,
      displayCurrency,
      convertAmount,
      loading,
      lastUpdate,
      currencyNotice,
      BASE_CURRENCY,
      allCurrencies
    }}>
      {children}
    </CurrencyContext.Provider>
  );
};
