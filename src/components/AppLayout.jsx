import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ExternalLink } from '@/components/external-link';

export const FOOTER_ROWS = [
  [['About','/about'],['Contact','/contact'],['Terms','/terms'],['Privacy','/privacy'],['Account deletion','/account-deletion']],
  [['COID Policy','/coid-policy'],['Report infringement','/report-infringement'],['Administrator','/admin']],
];

export function Header({ mode = 'dashboard', rightActions = [] }) {
  let links = [];
  if (mode === 'home') links = [{ label: 'Sign in', route: '/login' }, { label: 'Create account', route: '/signup' }];
  else if (mode === 'public-profile') links = [{ label: 'Home', route: '/' }, { label: 'Create account', route: '/signup' }, { label: 'Sign in', route: '/login' }];
  else if (mode === 'dashboard') links = [{ label: '← Dashboard', route: '/user/dashboard' }];
  else if (mode === 'profile') links = [{ label: 'Home', href: 'https://careofid.com/' }, { label: 'Back to Dashboard', route: '/user/dashboard' }, { label: 'Sign out', action: rightActions[0] }];
  return <View style={styles.header}><Pressable accessibilityRole="link" accessibilityLabel="CareOfID home" onPress={() => router.navigate('/')}><Text style={styles.brand}>CareOfID</Text></Pressable><View style={styles.headerLinks}>{links.map((item) => item.href ? <ExternalLink key={item.label} href={item.href} style={[styles.headerLink, styles.bold]}>{item.label}</ExternalLink> : item.action ? <Pressable key={item.label} onPress={item.action}><Text style={styles.headerLink}>{item.label}</Text></Pressable> : <Pressable key={item.label} onPress={() => router.push(item.route)}><Text style={[styles.headerLink, (mode === 'home' || mode === 'public-profile' || mode === 'profile') && styles.bold]}>{item.label}</Text></Pressable>)}</View></View>;
}
export function Footer() {
  return <View style={styles.footer}>{FOOTER_ROWS.map((row, i) =>
    <View key={i} style={styles.footerRow}>{row.map(([label, path]) =>
      <Text key={label} accessibilityRole="link" onPress={() => router.push(label === 'Administrator' ? '/admin-login' : path)} style={styles.footerLink}>{label}</Text>
    )}</View>
  )}<Text style={styles.copyright}>{String.fromCharCode(169)} 2026 CareOfID{String.fromCharCode(8482)}</Text></View>;
}
export function AppLayout({ children, header = 'dashboard', rightActions = [], scrollable = false, contentContainerStyle, refreshControl }) {
  const content = <><Header mode={header} rightActions={rightActions} />{children}<Footer /></>;
  return <View style={styles.page}>{scrollable ? <ScrollView refreshControl={refreshControl} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scrollContent, contentContainerStyle]}>{content}</ScrollView> : content}</View>;
}
export function Card({ children, style, ...props }) { return <View {...props} style={[styles.card, style]}>{children}</View>; }
export function PrimaryButton({ label, onPress, disabled, style }) { return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.button, disabled && styles.disabled, style]}><Text style={styles.buttonText}>{label}</Text></Pressable>; }
export function PublicInput(props) { return <TextInput {...props} style={[styles.input, props.style]} />; }
export function ProfileAvatar({ uri, name, size = 68 }) { return uri ? <Image source={{ uri }} contentFit="cover" style={{ width:size,height:size,borderRadius:size/2,borderWidth:2,borderColor:'#0866D9',padding:4,backgroundColor:'#fff' }} /> : <View style={[styles.avatarFallback,{width:size,height:size,borderRadius:size/2}]}><Text style={styles.avatarText}>{(name || 'C').slice(0,1).toUpperCase()}</Text></View>; }
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#F4F8FB'},scrollContent:{flexGrow:1},header:{minHeight:38,paddingHorizontal:9,backgroundColor:'#fff',borderBottomWidth:1,borderBottomColor:'#D0D2D4',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},brand:{fontSize:15,fontWeight:'800',color:'#142334'},headerLinks:{flexDirection:'row',alignItems:'center',gap:10,flexShrink:1},headerLink:{fontSize:12,color:'#005A9C',textDecorationLine:'underline'},bold:{fontWeight:'700'},footer:{alignItems:'center',marginTop:26,paddingHorizontal:8,gap:7},footerRow:{flexDirection:'row',justifyContent:'center',flexWrap:'wrap',columnGap:15,rowGap:5},footerLink:{fontSize:12,lineHeight:18,color:'#005A9C',textDecorationLine:'underline'},copyright:{fontSize:12,lineHeight:18,color:'#475569'},card:{width:'100%',padding:13,backgroundColor:'#fff',borderWidth:1,borderColor:'#D0D1D8',borderRadius:12,shadowColor:'#64748b',shadowOpacity:.1,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2},button:{height:44,paddingHorizontal:12,borderRadius:8,backgroundColor:'#0866D9',alignItems:'center',justifyContent:'center'},buttonText:{fontSize:13,fontWeight:'700',color:'#fff'},disabled:{opacity:.65},input:{height:44,paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:'#8395aa',backgroundColor:'#fff',fontSize:14,color:'#142334'},avatarFallback:{borderWidth:2,borderColor:'#0866D9',backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},avatarText:{fontSize:28,color:'#0866D9',fontWeight:'700'} });

export { CoidProfileContent } from '@/components/CoidProfileContent';
