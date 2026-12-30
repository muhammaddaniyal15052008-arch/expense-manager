import {useEffect,useId,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {anchorPanel} from '../utils/anchoredPanel'
import {attachPickerFocus,movePickerOptions} from '../utils/pickerFocus'
import Icon from './Icon'
export default function CategoryPicker({categories,value,onChange,addCategory,label='Category',allowAll=false,disabled=false}) {
  const [open,setOpen]=useState(false), [query,setQuery]=useState(''), [adding,setAdding]=useState(false), [error,setError]=useState('')
  const trigger=useRef(null), panel=useRef(null), input=useRef(null)
  const id=useId()
  const [active,setActive]=useState(null)
  const keyboardOpening=useRef(false)
  const options=(allowAll?['',...categories]:categories).filter(c=>(c || 'All categories').toLowerCase().includes(query.trim().toLowerCase()))
  const close=(focus=false)=>{setOpen(false);if(focus)trigger.current?.focus()}
  useEffect(()=>{
    if(!open)return
    const stopPositioning=anchorPanel(()=>trigger.current,()=>panel.current)
    const stopFocus=attachPickerFocus(trigger.current,panel.current,input.current,()=>setOpen(false),keyboardOpening.current)
    return ()=>{stopFocus();stopPositioning()}
  },[open])
  const choose=category=>{onChange(category);close(true)}
  const pending=useRef(false),[saving,setSaving]=useState(false)
  const add=async()=>{
    if(pending.current)return
    pending.current=true;setSaving(true)
    const origin=panel.current
    let restoreInput=false
    try{
      const result=await addCategory(query)
      if(panel.current!==origin)return
      if(result.error){setError(result.error);restoreInput=true;return}
      // Do not let an old completion steal focus or select into a new picker.
      const focused=document.activeElement
      if(!origin?.contains(focused)&&focused!==trigger.current&&focused!==document.body)return
      choose(result.category)
    }catch(err){
      if(panel.current===origin){setError(err?.message||'Category could not be saved.');restoreInput=true}
    }finally{
      pending.current=false;setSaving(false)
      if(restoreInput)requestAnimationFrame(()=>{
        if(panel.current===origin&&document.activeElement===document.body&&!input.current?.disabled)input.current?.focus()
      })
    }
  }
  const moveFocus=e=>{if(!adding)movePickerOptions(e,panel.current,'.category-option',input.current)}
  return <div className="category-picker">
    <button ref={trigger} disabled={disabled} aria-label={label+': '+(value||'All categories')} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} type="button" className="input picker-trigger" onClick={e=>{keyboardOpening.current=e.detail===0;setActive(value);setQuery('');setAdding(false);setError('');setOpen(!open)}}><span>{value||'All categories'}</span><Icon name="down" size={17}/></button>
    {open&&createPortal(<div ref={panel} id={id} role="dialog" aria-label={'Choose '+label.toLowerCase()} className="category-panel" onKeyDown={moveFocus} style={{visibility:'hidden'}}>
      <div className="category-panel-heading"><h3>{adding?'New category':'Choose category'}</h3><button className="icon-button" type="button" aria-label="Close category picker" onClick={()=>close(true)}><Icon name="close" size={16}/></button></div>
      <label className="search-field"><Icon name="search" size={17}/><input ref={input} disabled={adding&&saving} type="search" aria-label={adding?'New category name':'Search categories'} placeholder={adding?'e.g. Freelance expenses':'Search categories'} value={query} onChange={e=>{setQuery(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(adding)add();else if(options.length===1)choose(options[0])}}}/></label>
      {adding?<div className="category-create"><button type="button" className="primary-button" disabled={saving} onClick={add}>{saving?'Saving…':'Add category'}</button><button type="button" className="text-button" disabled={saving} onClick={()=>{setAdding(false);setQuery('');setError('');input.current?.focus()}}>Cancel</button>{error&&<p role="alert" className="error-text">{error}</p>}</div>:<>
        <div className="category-options">{options.length?options.map(c=><button key={c} type="button" tabIndex={c===(options.includes(active)?active:options[0])?0:-1} onFocus={()=>setActive(c)} aria-pressed={c===value} className={'category-option '+(c===value?'selected':'')} onClick={()=>choose(c)}><span>{c||'All categories'}</span>{c===value&&<Icon name="check" size={17}/>}</button>):<p className="muted small p-3">No matching categories</p>}</div>
        {addCategory&&<button type="button" className="category-add" disabled={saving} onClick={()=>{setAdding(true);setError('');input.current?.focus()}}><Icon name="plus" size={17}/> Create custom category</button>}
      </>}
    </div>,document.body)}
  </div>
}
