import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { searchContactTickets, ticketStatuses, ticketStatusLabel, updateContactTicket } from '@/services/api/admin-contact-tickets';

const statuses = [['all','All statuses'], ...ticketStatuses.map((v) => [v,ticketStatusLabel(v)])];
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F4F8FB'}, card:{width:'auto',marginHorizontal:4,marginTop:8},
  link:{color:'#005A9C',fontSize:13,textDecorationLine:'underline'}, title:{fontSize:22,fontWeight:'700',color:'#142334',marginTop:12},
  text:{fontSize:14,lineHeight:18,color:'#142334'}, label:{fontSize:14,fontWeight:'700',color:'#142334',marginTop:14,marginBottom:5},
  input:{height:44,borderWidth:1,borderColor:'#8395AA',borderRadius:8,paddingHorizontal:10,backgroundColor:'#fff',color:'#142334',fontSize:14},
  heading:{fontSize:17,fontWeight:'700',color:'#142334',marginTop:22}, error:{fontSize:14,color:'#B91C1C',marginTop:8},
  backdrop:{flex:1,backgroundColor:'#0008',justifyContent:'center',alignItems:'center',padding:24},
  dialog:{width:'100%',maxWidth:360,backgroundColor:'#fff',borderRadius:8,paddingHorizontal:12},
  option:{height:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#D0D1D8'},
});
function Picker({label,value,options,onChange}) {
  const [open,setOpen]=useState(false);
  return <><Text style={styles.label}>{label}</Text><Pressable accessibilityRole="button" onPress={()=>setOpen(true)} style={[styles.input,{justifyContent:'center'}]}><Text style={styles.text}>{options.find(x=>x[0]===value)?.[1]}　⌄</Text></Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}><Pressable style={styles.backdrop} onPress={()=>setOpen(false)}><View style={styles.dialog}>{options.map(([key,name])=><Pressable key={key} style={styles.option} onPress={()=>{onChange(key);setOpen(false)}}><Text style={[styles.text,key===value&&{color:'#087F8C',fontWeight:'700'}]}>{name}</Text><Text style={styles.text}>{key===value?'◉':'○'}</Text></Pressable>)}</View></Pressable></Modal></>;
}
function Ticket({ticket,onUpdated}) {
 const [status,setStatus]=useState(ticket.status),[note,setNote]=useState(ticket.resolutionNote||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){setBusy(true);setError('');try{await updateContactTicket(ticket.id,status,note);onUpdated()}catch(e){setError(e.response?.data?.error?.message||'Could not update ticket.')}finally{setBusy(false)}}
 return <View><Text style={styles.heading}>{ticket.referenceCode} · {ticket.subject}</Text><Text style={[styles.text,{fontWeight:'700'}]}>{ticket.name} · {ticket.email}</Text><Text style={styles.text}>{ticketStatusLabel(ticket.status)} · {ticket.submittedAt}</Text><Text style={[styles.text,{marginTop:8}]}>{ticket.message}</Text><Picker label="Status" value={status} options={ticketStatuses.map(v=>[v,ticketStatusLabel(v)])} onChange={setStatus}/><Field label="Internal note" multiline value={note} onChangeText={setNote}/>{error?<Text style={styles.error}>{error}</Text>:null}<PrimaryButton label={busy?'Updating...':'Update ticket'} disabled={busy} onPress={save} style={{alignSelf:'flex-start',marginTop:10}}/></View>;
}
export default function ContactTicketsScreen() {
 const {authenticated}=useSelector(x=>x.adminSession);const [input,setInput]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState('all'),[rows,setRows]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{if(!authenticated)return;setLoading(true);setError('');try{setRows(await searchContactTickets(status,query))}catch(e){setError(e.response?.status===403?'You do not have access to contact requests.':'Could not load contact requests. Please try again.')}finally{setLoading(false)}},[authenticated,status,query]);
 useFocusEffect(useCallback(()=>{load()},[load]));
 return <SafeAreaView style={styles.safe} edges={['bottom']}><AppLayout header="none" scrollable><Card style={styles.card}><Text style={styles.link} onPress={()=>router.dismissTo('/admin')}>← Administrator dashboard</Text><Text style={styles.title}>Contact requests</Text><Text style={[styles.text,{marginTop:8}]}>Only messages submitted through the CareOfID contact form appear here.</Text><Text style={styles.label}>Search reference, name, email, subject, or message</Text><TextInput value={input} onChangeText={setInput} style={styles.input}/><Picker label="Status" value={status} options={statuses} onChange={setStatus}/><PrimaryButton label="Search" onPress={()=>setQuery(input)} style={{alignSelf:'flex-start',marginTop:10}}/>{loading?<ActivityIndicator color="#0866D9" style={{marginTop:12}}/>:null}{error?<Text accessibilityRole="alert" style={styles.error}>{error} <Text style={styles.link} onPress={load}>Retry</Text></Text>:null}{rows?.length===0?<Text style={[styles.text,{marginTop:14}]}>No contact requests.</Text>:null}{rows?.map(t=><Ticket key={t.id} ticket={t} onUpdated={load}/>)}</Card></AppLayout></SafeAreaView>;
}
