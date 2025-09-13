<script lang="ts">
  export let slug: string;
  export let name: string;
  export let icon: string;
  export let desc: string = '';
</script>

<a class="tile" href={`/category/${slug}`} aria-label={name}>
  <div class="icon">{icon}</div>
  <div>
    <div class="name">{name}</div>
    {#if desc}<div class="desc">{desc}</div>{/if}
  </div>
</a>
