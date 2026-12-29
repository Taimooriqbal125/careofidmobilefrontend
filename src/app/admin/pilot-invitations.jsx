import { InvitationCard } from '@/components/InvitationCard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { listInvitations, invitationDetail, mutateInvitation } from '@/services/api/pilot-invitations';
import { getAdminGeneration } from '@/services/auth/admin-session';

function Select({label,value,options,onChange,disabled}) {
 const [open,setOpen]=useState(false);
 return <><Text style={s.label}>{label}</Text><Pressable disabled={disabled} style={s.select} onPress={()=>setOpen(!open)}><Text style={s.text}>{options.find(x=>x[0]===value)?.[1]}</Text><Text>⌄</Text></Pressable>{open&&options.map(([v,t])=><Pressable key={v} disabled={disabled} style={[s.option,v===value&&{backgroundColor:'#E8F0FE'}]} onPress={()=>{onChange(v);setOpen(false)}}><Text style={s.text}>{t}</Text></Pressable>)}</>;
}
const days=[7,14,30].map(value=>[value,value+' days']);
const statuses=['all','available','used','revoked','expired'];
function Form({id}) {
 const [email,setEmail]=useState(''),[validDays,setDays]=useState(7),[reason,setReason]=useState(''),[password,setPassword]=useState('');
 const [q,setQ]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(1);
 const [list,setList]=useState(null),[item,setItem]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const lock=useRef(false),sequence=useRef(0),active=useRef(false);
 useEffect(()=>{const timer=setTimeout(()=>{setSearch(q.trim());setPage(1)},350);return()=>clearTimeout(timer)},[q]);
 const load=useCallback(async()=>{
  const seq=++sequence.current,generation=getAdminGeneration();setLoading(true);
  try{const result=id?await invitationDetail(id):await listInvitations({page,perPage:20,status,q:search});if(active.current&&seq===sequence.current&&generation===getAdminGeneration()){if(id)setItem(result);else setList(result)}}
  catch{if(active.current&&seq===sequence.current)setError('Could not load invitations. Please try again.')}
  finally{if(active.current&&seq===sequence.current)setLoading(false)}
 },[id,page,status,search]);
 useFocusEffect(useCallback(()=>{active.current=true;load();return()=>{active.current=false;sequence.current++;setPassword('')}},[load]));
 async function submit(action){
  if(lock.current)return;
  if(!id&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return setError('Enter a valid invitee email.');
  if(reason.trim().length<10||reason.trim().length>1000)return setError('Enter a reason between 10 and 1,000 characters.');
  if(!password)return setError('Enter your Superadmin password.');
  lock.current=true;setBusy(true);setError('');setMessage('');const generation=getAdminGeneration();
  try{const result=await mutateInvitation(id,action,{...(!id?{email:email.trim()}:{}),...(action!=='revoke'?{validDays}:{}),reason:reason.trim(),currentPassword:password});
   if(!active.current||generation!==getAdminGeneration())return;
   setPassword('');setReason('');setMessage(result.message);
   if(action==='resend'){router.replace({pathname:'/admin/pilot-invitations',params:{id:String(result.invitation.id)}});return}
   await load();
  }catch(e){if(active.current&&generation===getAdminGeneration()){setError(e.response?.data?.error?.message||'The outcome could not be confirmed. Refresh before trying again.');if(e.response?.status===409)await load()}}
  finally{lock.current=false;if(active.current){setBusy(false);setPassword('')}}
 }
 const allowed=item&&['available','expired'].includes(item.status);
 const confirm=action=>Alert.alert(action==='resend'?'Replace invitation?':'Revoke invitation?',action==='resend'?'The previous link will stop working. A replacement invitation will be queued for email delivery.':'This invitation link will stop working. Existing user accounts are unaffected.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>submit(action)}]);
 return <SafeAreaView style={s.safe} edges={['bottom']}><HeaderKeyboardAvoidingView><AppLayout header="none" scrollable><Card style={s.card}>
 <Text style={s.link} onPress={()=>id?router.replace('/admin/pilot-invitations'):router.dismissTo('/admin')}>{id?'← Pilot invitations':'← Administrator dashboard'}</Text>
 <Text style={s.title}>{id?'Invitation details':'Pilot invitations'}</Text>
 {!id&&<Text style={s.description}>Create an email-bound, one-time registration link. Links expire automatically and cannot be reused.</Text>}
 {!!message&&<Text accessibilityLiveRegion="polite" style={s.success}>{message}</Text>}{!!error&&<Text accessibilityRole="alert" style={s.error}>{error} <Text style={s.link} onPress={()=>{setError('');load()}}>Refresh</Text></Text>}
 {id?item&&<><Text style={s.description}>{item.email}</Text>{[['Status',item.status],['Administrative reason',item.reason],['Created',item.createdAt],['Expires',item.expiresAt],['Used',item.usedAt],['Revoked',item.revokedAt],['Created by',item.createdBy?.displayName]].map(([label,value])=><Text key={label} style={s.description}><Text style={{fontWeight:'700'}}>{label}: </Text>{label==='Created'||label==='Expires'||label==='Used'||label==='Revoked'?value?new Date(value).toLocaleString():'—':value||'—'}</Text>)}</>:<Field placeholder="invitee@example.com" label="Invitee email" value={email} onChangeText={setEmail} keyboardType="email-address" editable={!busy}/>}
 {(!id||allowed)&&<><Select label="Valid for" value={validDays} options={days} onChange={setDays} disabled={busy}/><Field placeholder={id ? "Explain why you are renewing or revoking this invitation" : "Explain why you are inviting this person"} label="Administrative reason" multiline value={reason} onChangeText={setReason} maxLength={1000} editable={!busy}/><Field placeholder="Enter your current Superadmin password" label="Confirm your Superadmin password" secureTextEntry value={password} onChangeText={setPassword} editable={!busy}/>
 {!id?<PrimaryButton label={busy?'Creating...':'Create and email invitation'} disabled={busy} onPress={()=>submit('create')} style={s.action}/>:<View style={{gap:8,marginTop:12}}><PrimaryButton label="Resend invitation" disabled={busy} onPress={()=>confirm('resend')}/><PrimaryButton label="Revoke invitation" disabled={busy} onPress={()=>confirm('revoke')}/></View>}</>}
 {!id&&<><Text style={s.section}>Recent invitations</Text>{list?.invitationOnly===false&&<Text style={s.description}>Registration is currently open. An invitation is not required to sign up.</Text>}
 {!!list&&(list.pagination.total>0||!!search||status!=='all')&&<><PublicInput accessibilityLabel="Search invitation email" value={q} maxLength={254} onChangeText={setQ} placeholder="Search by invitee email" placeholderTextColor="#7A8797"/><Select label="Status" value={status} options={statuses.map(v=>[v,v==='all'?'All statuses':v])} onChange={v=>{setStatus(v);setPage(1)}}/></>}
 {loading?<Text style={s.description}>Loading invitations...</Text>:list?.invitations.length===0?<Text style={s.description}>{status==='all'&&!search?'No pilot invitations have been created.':'No matching invitations.'}</Text>:null}
 {list?.invitations.map(inv=><InvitationCard key={inv.id} invitation={inv} onRefresh={load} onUpdated={async (updated, notice)=>{
  setList(previous=>previous?{...previous,invitations:previous.invitations.map(record=>record.id===updated.id?updated:record)}:previous);
  setMessage(notice);
  await load();
 }}/>)}
 {list&&list.pagination.totalPages>1&&<View style={{gap:8,marginTop:12}}><PrimaryButton label="Previous" disabled={loading||page===1} onPress={()=>setPage(page-1)}/><Text>{page} / {list.pagination.totalPages}</Text><PrimaryButton label="Next" disabled={loading||page>=list.pagination.totalPages} onPress={()=>setPage(page+1)}/></View>}</>}
 </Card></AppLayout></HeaderKeyboardAvoidingView></SafeAreaView>
}
export default function Invitations(){const admin=useSelector(s=>s.adminSession.admin);const p=useLocalSearchParams();const id=typeof p.id==='string'&&/^[1-9]\d*$/.test(p.id)?Number(p.id):null;return admin?.role==='superadmin'&&admin.mfaEnabled?<Form key={String(id)+':'+getAdminGeneration()} id={id}/>:<Text>Superadmin access is required.</Text>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},card:{width:'auto',marginHorizontal:2,marginTop:8},link:{color:'#005A9C',fontSize:13,textDecorationLine:'underline'},title:{fontSize:22,fontWeight:'700',color:'#142334',marginTop:12},description:{fontSize:14,lineHeight:19,color:'#142334',marginTop:10},text:{fontSize:14,color:'#142334'},label:{fontSize:14,fontWeight:'700',color:'#142334',marginTop:14,marginBottom:5},select:{height:44,paddingHorizontal:10,borderWidth:1,borderColor:'#8395AA',borderRadius:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},option:{padding:10},action:{alignSelf:'flex-start',marginTop:12},section:{fontSize:17,fontWeight:'700',color:'#142334',marginTop:16},record:{padding:10,borderWidth:1,borderColor:'#D0D1D8',borderRadius:10,marginTop:8},error:{color:'#B91C1C',marginTop:10},success:{color:'#14532D',marginTop:10}});

