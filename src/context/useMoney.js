import {useCurrency} from './currencyData'
export function useMoney(){
  const {displayCurrency,convertAmount}=useCurrency()
  const format=(amount,currency)=>new Intl.NumberFormat('en-PK',{style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(amount).replace(/\u00a0/g,' ').replace(/^-/,'−')
  const compactMoney=amount=>new Intl.NumberFormat('en-PK',{notation:'compact',maximumFractionDigits:0}).format(convertAmount(amount))
  return {compactMoney,money:amount=>format(convertAmount(amount),displayCurrency),pkr:amount=>format(amount,'PKR'),currency:displayCurrency}
}
