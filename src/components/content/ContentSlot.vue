<template><section ref="host" class="sc-slot" aria-label="推荐内容" hidden /></template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { getContentRuntime } from '../../content/index.js'
const props = defineProps({ slotId: { type: String, required: true } })
const host = ref(null)
let stop
onMounted(() => { stop = getContentRuntime()?.attach(host.value, { slotId: props.slotId }) })
onBeforeUnmount(() => stop?.())
</script>
