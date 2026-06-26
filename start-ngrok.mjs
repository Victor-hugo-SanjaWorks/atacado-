import ngrok from 'ngrok';

async function startNgrok() {
  try {
    const url = await ngrok.connect(5173);
    console.log('\n🌐 Ngrok URL:', url);
    console.log('Abra este link em outro dispositivo para testar!\n');
  } catch (err) {
    console.error('Erro ao conectar Ngrok:', err);
    process.exit(1);
  }
}

startNgrok();
