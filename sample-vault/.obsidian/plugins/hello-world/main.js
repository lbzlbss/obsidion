api.registerCommand({
  id: 'greet',
  name: 'Hello World（插件）',
  callback: function () {
    api.log('Hello from hello-world plugin');
    return '已执行 Hello World 插件命令';
  },
});
