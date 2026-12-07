<template>
  <div class="page">
    <main>
      <slot />
    </main>
    <footer>
      <a href="https://www.github.com/sovrin">kamlowski.com</a> – {{ new Date().getFullYear() }}
    </footer>
  </div>
</template>
