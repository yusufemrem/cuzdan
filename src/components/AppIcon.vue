<script setup lang="ts">
import { computed, type Component } from 'vue'
import {
  ShoppingCart, Utensils, Bus, Fuel, House, Receipt, ShoppingBag, HeartPulse, Ticket, Coffee, Repeat,
  Sparkles, TreePalm, Ellipsis, Wallet, BriefcaseBusiness, Gift, Undo2, Car, Plane, Dumbbell,
  GraduationCap, Baby, PawPrint, Smartphone, Shirt, Gamepad2, Music, Wifi, Lightbulb, Droplet, Flame,
  Landmark, Hammer, Pill, Book, Beer, Pizza, Train, Bike, SquareParking, Scissors, Tv, Laptop, Gem,
  HandCoins, Building2, PiggyBank, CircleDollarSign, ShieldCheck, Target,
} from 'lucide-vue-next'

const props = withDefaults(defineProps<{ name: string; size?: number; stroke?: number }>(), { size: 20, stroke: 2 })

const icons: Record<string, Component> = {
  cart: ShoppingCart, utensils: Utensils, bus: Bus, fuel: Fuel, house: House, receipt: Receipt,
  bag: ShoppingBag, heart: HeartPulse, ticket: Ticket, coffee: Coffee, repeat: Repeat, sparkles: Sparkles,
  palm: TreePalm, more: Ellipsis, wallet: Wallet, briefcase: BriefcaseBusiness, gift: Gift, undo: Undo2,
  car: Car, plane: Plane, dumbbell: Dumbbell, school: GraduationCap, baby: Baby, paw: PawPrint,
  phone: Smartphone, shirt: Shirt, game: Gamepad2, music: Music, wifi: Wifi, bulb: Lightbulb,
  water: Droplet, flame: Flame, bank: Landmark, tools: Hammer, pill: Pill, book: Book, beer: Beer,
  pizza: Pizza, train: Train, bike: Bike, parking: SquareParking, scissors: Scissors, tv: Tv,
  laptop: Laptop, gem: Gem, coins: HandCoins, building: Building2, piggy: PiggyBank, dollar: CircleDollarSign, shield: ShieldCheck, target: Target,
}

const comp = computed(() => icons[props.name] ?? Ellipsis)
</script>

<script lang="ts">
export const ICON_KEYS = [
  'cart', 'utensils', 'coffee', 'pizza', 'beer', 'bus', 'train', 'car', 'fuel', 'parking', 'bike', 'plane',
  'house', 'receipt', 'bulb', 'water', 'flame', 'wifi', 'phone', 'repeat', 'tv', 'bag', 'shirt', 'gem',
  'heart', 'pill', 'dumbbell', 'sparkles', 'scissors', 'ticket', 'game', 'music', 'book', 'school', 'baby',
  'paw', 'palm', 'laptop', 'tools', 'gift', 'bank', 'building', 'wallet', 'briefcase', 'coins', 'piggy',
  'dollar', 'shield', 'target', 'undo', 'more',
]
export const COLOR_CHOICES = [
  '#5ec5a0', '#4fc4b0', '#56c2d6', '#6aa8f0', '#9b8cf2', '#c07ef0', '#ef7fa8', '#e79ad6',
  '#ef6b6b', '#f28b6b', '#e8a84c', '#e8c547', '#c49a6c', '#9aa4b2',
]
</script>

<template>
  <component :is="comp" :size="size" :stroke-width="stroke" aria-hidden="true" />
</template>
