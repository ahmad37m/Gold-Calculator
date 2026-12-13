import React from 'react';
import {View,Text} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {Metal} from '../domain/gold';
import {C,s,money} from '../theme';

export function Header({title,sub}:{title:string;sub:string}){return <View style={s.header}><View><Text style={s.eyebrow}>حَاسِبَةُ الذَّهَب</Text><Text style={s.h1}>{title}</Text><Text style={s.muted}>{sub}</Text></View><View style={s.mark}><Ionicons name="diamond-outline" size={24} color={C.gold}/></View></View>}
export function Card({children,style}:any){return <View style={[s.card,style]}>{children}</View>}
export function Section({children}:{children:string}){return <Text style={s.section}>{children}</Text>}
export function Price({label,value,metal='gold'}:{label:string;value:number|null;metal?:Metal}){return <View style={s.priceRow}><View style={s.karat}><Text style={s.gold}>{label}</Text></View><View style={{flex:1}}><Text style={s.white}>{metal==='gold'?'ذهب':'فضة'} عيار {label}</Text><Text style={s.muted}>ريال سعودي / جرام</Text></View><Text style={s.price}>{value===null?'—':money(value)}</Text></View>}
