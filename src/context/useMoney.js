import {useCurrency} from './currencyData'
export function useMoney(){
  const {displayCurrency,convertAmount}=useCurrency()
  const format=(amount,currency)=>new Intl.NumberFormat('en-PK',{style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(amount)
  return {money:amount=>format(convertAmount(amount),displayCurrency),pkr:amount=>format(amount,'PKR'),currency:displayCurrency}
}
