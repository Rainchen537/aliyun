import { NodeSSH } from 'node-ssh';
import dotenv from 'dotenv';

dotenv.config();

// 创建SSH连接
export async function createSSHConnection(config) {
  const ssh = new NodeSSH();
  
  try {
    await ssh.connect({
      host: config.host,
      username: config.username,
      password: config.password,
      readyTimeout: 30000,
      keepaliveInterval: 10000,
      keepaliveCountMax: 10
    });
    
    return ssh;
  } catch (error) {
    console.error('SSH连接失败:', error);
    throw new Error(`SSH连接失败: ${error.message}`);
  }
}

// 执行SSH命令
export async function executeSSHCommand(host, username, password, command) {
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    const result = await ssh.execCommand(command, {
      options: { pty: true }
    });
    
    return {
      success: true,
      stdout: result.stdout,
      stderr: result.stderr,
      code: result.code,
      signal: result.signal
    };
  } catch (error) {
    console.error('SSH命令执行失败:', error);
    return {
      success: false,
      error: error.message
    };
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 修改root密码
export async function changeRootPassword(host, username, password) {
  const newPassword = process.env.NEW_ROOT_PASSWORD || 'wjy520520';
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    // 修改root密码的命令
    const changePasswordCmd = `echo 'root:${newPassword}' | chpasswd`;
    
    const result = await ssh.execCommand(changePasswordCmd, {
      options: { pty: true }
    });
    
    if (result.code === 0) {
      console.log(`成功修改设备 ${host} 的root密码`);
      return {
        success: true,
        message: '密码修改成功'
      };
    } else {
      throw new Error(`密码修改失败: ${result.stderr}`);
    }
  } catch (error) {
    console.error(`修改root密码失败 (${host}):`, error);
    throw new Error(`修改root密码失败: ${error.message}`);
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 测试SSH连接
export async function testSSHConnection(host, username, password) {
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    // 执行简单的测试命令
    const result = await ssh.execCommand('echo "连接测试成功" && whoami');
    
    return {
      success: true,
      message: 'SSH连接测试成功',
      output: result.stdout,
      user: result.stdout.split('\n')[1]?.trim()
    };
  } catch (error) {
    console.error(`SSH连接测试失败 (${host}):`, error);
    return {
      success: false,
      error: error.message
    };
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 上传文件到远程服务器
export async function uploadFile(host, username, password, localPath, remotePath) {
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    const result = await ssh.putFile(localPath, remotePath);
    
    if (result) {
      return {
        success: true,
        message: '文件上传成功'
      };
    } else {
      throw new Error('文件上传失败');
    }
  } catch (error) {
    console.error(`文件上传失败 (${host}):`, error);
    throw new Error(`文件上传失败: ${error.message}`);
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 下载文件从远程服务器
export async function downloadFile(host, username, password, remotePath, localPath) {
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    const result = await ssh.getFile(localPath, remotePath);
    
    if (result) {
      return {
        success: true,
        message: '文件下载成功'
      };
    } else {
      throw new Error('文件下载失败');
    }
  } catch (error) {
    console.error(`文件下载失败 (${host}):`, error);
    throw new Error(`文件下载失败: ${error.message}`);
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 创建交互式SSH会话
export async function createInteractiveSSHSession(host, username, password, onData, onClose, onError) {
  let ssh = null;
  
  try {
    ssh = await createSSHConnection({ host, username, password });
    
    const shell = await ssh.requestShell();
    
    // 监听数据输出
    shell.on('data', (data) => {
      if (onData) {
        onData(data.toString());
      }
    });
    
    // 监听错误
    shell.on('error', (error) => {
      console.error('SSH Shell错误:', error);
      if (onError) {
        onError(error);
      }
    });
    
    // 监听关闭
    shell.on('close', () => {
      console.log('SSH Shell已关闭');
      if (onClose) {
        onClose();
      }
      if (ssh) {
        ssh.dispose();
      }
    });
    
    return {
      success: true,
      shell,
      ssh,
      write: (data) => shell.write(data),
      end: () => {
        shell.end();
        if (ssh) {
          ssh.dispose();
        }
      }
    };
  } catch (error) {
    console.error(`创建交互式SSH会话失败 (${host}):`, error);
    if (ssh) {
      ssh.dispose();
    }
    throw new Error(`创建交互式SSH会话失败: ${error.message}`);
  }
}

// 批量执行SSH命令
export async function batchExecuteSSHCommand(hosts, command) {
  const results = [];
  
  for (const hostConfig of hosts) {
    try {
      const result = await executeSSHCommand(
        hostConfig.host,
        hostConfig.username,
        hostConfig.password,
        command
      );
      
      results.push({
        host: hostConfig.host,
        ...result
      });
    } catch (error) {
      results.push({
        host: hostConfig.host,
        success: false,
        error: error.message
      });
    }
  }
  
  return results;
}

// 检查服务器状态
export async function checkServerStatus(host, username, password) {
  const commands = {
    uptime: 'uptime',
    memory: 'free -h',
    disk: 'df -h',
    cpu: 'top -bn1 | grep "Cpu(s)" | head -1',
    load: 'cat /proc/loadavg',
    processes: 'ps aux --sort=-%cpu | head -10'
  };
  
  const status = {};
  
  for (const [key, command] of Object.entries(commands)) {
    try {
      const result = await executeSSHCommand(host, username, password, command);
      status[key] = result.success ? result.stdout : result.error;
    } catch (error) {
      status[key] = `执行失败: ${error.message}`;
    }
  }
  
  return status;
}
