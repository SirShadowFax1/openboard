import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app element');

app.innerHTML = `
  <main class="placeholder">
    <h1>Open Board</h1>
    <div class="rule"></div>
    <p>Chess with 3D medieval pieces. In development.</p>
  </main>
`;
