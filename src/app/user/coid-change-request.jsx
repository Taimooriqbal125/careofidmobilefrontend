import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExternalLink } from '@/components/external-link';
import { getCustomerCoid } from '@/services/api/customer-coid';
import { CustomerCoidRequests } from '@/components/CustomerCoidRequests';

const footer = [[['About','/about'],['Contact','/contact'],['Terms','/terms'],['Privacy','/privacy'],['Account deletion','/account-deletion']],[['COID Policy','/coid-policy'],['Report infringement','/report-infringement'],['Administrator','/admin']]];
export default function CoidChangeRequestScreen() {
  const [coid, setCoid] = useState(undefined);
  useEffect(() => { let active = true; getCustomerCoid().then((value) => { if (active) setCoid(value); }).catch(() => { if (active) setCoid(null); }); return () => { active = false; }; }, []);
  return <SafeAreaView style={styles.safe} edges={['top']}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><Text style={styles.brand}>CareOfID</Text></View>
    {coid === undefined ? <View style={styles.card}><ActivityIndicator color="#0866D9" /></View> : <CustomerCoidRequests coid={coid} />}
    <View style={styles.footer}>{footer.map((row,index)=><View key={index} style={styles.row}>{row.map(([label,path])=><ExternalLink key={label} href={`https://careofid.com${path}`} style={styles.footerLink}>{label}</ExternalLink>)}</View>)}<Text style={styles.copyright}>{String.fromCharCode(169)} 2026 CareOfID{String.fromCharCode(8482)}</Text></View>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},content:{flexGrow:1,paddingBottom:20},header:{height:35,backgroundColor:'#fff',borderBottomWidth:1,borderBottomColor:'#D0D2D4',justifyContent:'center',paddingHorizontal:9,marginBottom:8},brand:{color:'#142334',fontSize:15,fontWeight:'800'},card:{marginHorizontal:2,marginTop:8,padding:13,backgroundColor:'#fff',borderWidth:1,borderColor:'#D0D1D8',borderRadius:12,alignItems:'center'},footer:{alignItems:'center',marginTop:26,paddingHorizontal:8,gap:7},row:{flexDirection:'row',justifyContent:'center',flexWrap:'wrap',columnGap:15,rowGap:5},footerLink:{color:'#005A9C',fontSize:12,lineHeight:18,textDecorationLine:'underline'},copyright:{color:'#475569',fontSize:12,lineHeight:18}});
