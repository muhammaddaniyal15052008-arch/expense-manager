import {createContext,useContext} from 'react'
export const AccountData=createContext(null)
export function useAccount(){return useContext(AccountData)}
