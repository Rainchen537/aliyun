import db from '../config/database.js';
import { executeSSHCommand, createSSHConnection } from './ssh.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 执行初始化脚本
export async function executeInitScript(deviceId, scriptId) {
  try {
    // 获取设备信息
    const [devices] = await db.execute(
      'SELECT * FROM single_ip_devices WHERE id = ?',
      [deviceId]
    );

    if (devices.length === 0) {
      throw new Error('设备未找到');
    }

    // 获取脚本内容
    const [scripts] = await db.execute(
      'SELECT * FROM init_scripts WHERE id = ? AND is_active = TRUE',
      [scriptId]
    );

    if (scripts.length === 0) {
      throw new Error('脚本未找到或已禁用');
    }

    const device = devices[0];
    const script = scripts[0];

    console.log(`开始为设备 ${device.ip_address} 执行脚本: ${script.name}`);

    // 创建临时脚本文件
    const tempScriptPath = await createTempScript(script.script_content);

    try {
      // 上传脚本到远程服务器
      const remoteScriptPath = `/tmp/init_script_${Date.now()}.sh`;
      await uploadScriptToRemote(
        device.ip_address,
        device.ssh_username,
        device.ssh_password,
        tempScriptPath,
        remoteScriptPath
      );

      // 执行脚本
      const result = await executeRemoteScript(
        device.ip_address,
        device.ssh_username,
        device.ssh_password,
        remoteScriptPath
      );

      // 清理远程脚本文件
      await cleanupRemoteScript(
        device.ip_address,
        device.ssh_username,
        device.ssh_password,
        remoteScriptPath
      );

      console.log(`设备 ${device.ip_address} 脚本执行完成`);

      return {
        success: true,
        message: '脚本执行成功',
        output: result.stdout,
        error: result.stderr
      };

    } finally {
      // 清理本地临时文件
      await cleanupTempScript(tempScriptPath);
    }

  } catch (error) {
    console.error('执行初始化脚本失败:', error);
    throw new Error(`执行初始化脚本失败: ${error.message}`);
  }
}

// 创建临时脚本文件
async function createTempScript(scriptContent) {
  try {
    const tempDir = path.join(__dirname, '..', 'temp');
    
    // 确保临时目录存在
    try {
      await fs.access(tempDir);
    } catch {
      await fs.mkdir(tempDir, { recursive: true });
    }

    const fileName = `script_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.sh`;
    const filePath = path.join(tempDir, fileName);

    // 添加shebang和设置执行权限
    const fullScript = `#!/bin/bash\nset -e\n\n${scriptContent}`;

    await fs.writeFile(filePath, fullScript, { mode: 0o755 });

    return filePath;
  } catch (error) {
    throw new Error(`创建临时脚本文件失败: ${error.message}`);
  }
}

// 上传脚本到远程服务器
async function uploadScriptToRemote(host, username, password, localPath, remotePath) {
  let ssh = null;

  try {
    ssh = await createSSHConnection({ host, username, password });

    // 上传文件
    await ssh.putFile(localPath, remotePath);

    // 设置执行权限
    await ssh.execCommand(`chmod +x ${remotePath}`);

    console.log(`脚本已上传到 ${host}:${remotePath}`);

  } catch (error) {
    throw new Error(`上传脚本失败: ${error.message}`);
  } finally {
    if (ssh) {
      ssh.dispose();
    }
  }
}

// 执行远程脚本
async function executeRemoteScript(host, username, password, scriptPath) {
  try {
    console.log(`在 ${host} 上执行脚本: ${scriptPath}`);

    const result = await executeSSHCommand(
      host,
      username,
      password,
      `bash ${scriptPath}`
    );

    if (!result.success) {
      throw new Error(result.error);
    }

    return {
      stdout: result.stdout || '',
      stderr: result.stderr || '',
      code: result.code
    };

  } catch (error) {
    throw new Error(`执行远程脚本失败: ${error.message}`);
  }
}

// 清理远程脚本文件
async function cleanupRemoteScript(host, username, password, scriptPath) {
  try {
    await executeSSHCommand(
      host,
      username,
      password,
      `rm -f ${scriptPath}`
    );

    console.log(`已清理远程脚本文件: ${host}:${scriptPath}`);

  } catch (error) {
    console.warn(`清理远程脚本文件失败: ${error.message}`);
  }
}

// 清理本地临时脚本文件
async function cleanupTempScript(filePath) {
  try {
    await fs.unlink(filePath);
    console.log(`已清理临时脚本文件: ${filePath}`);
  } catch (error) {
    console.warn(`清理临时脚本文件失败: ${error.message}`);
  }
}

// 验证脚本内容
export function validateScriptContent(scriptContent) {
  const errors = [];

  // 基本验证
  if (!scriptContent || scriptContent.trim().length === 0) {
    errors.push('脚本内容不能为空');
    return { valid: false, errors };
  }

  // 检查危险命令
  const dangerousCommands = [
    'rm -rf /',
    'mkfs',
    'fdisk',
    'parted',
    'dd if=/dev/zero',
    'shutdown',
    'reboot',
    'halt',
    'poweroff'
  ];

  const lowerScript = scriptContent.toLowerCase();
  for (const cmd of dangerousCommands) {
    if (lowerScript.includes(cmd)) {
      errors.push(`检测到危险命令: ${cmd}`);
    }
  }

  // 检查是否包含交互式命令
  const interactiveCommands = [
    'read ',
    'passwd ',
    'su ',
    'sudo -i',
    'mysql -p',
    'psql'
  ];

  for (const cmd of interactiveCommands) {
    if (lowerScript.includes(cmd)) {
      errors.push(`检测到可能的交互式命令: ${cmd}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// 批量执行脚本
export async function batchExecuteScript(deviceIds, scriptId) {
  const results = [];

  for (const deviceId of deviceIds) {
    try {
      const result = await executeInitScript(deviceId, scriptId);
      results.push({
        deviceId,
        success: true,
        ...result
      });
    } catch (error) {
      results.push({
        deviceId,
        success: false,
        error: error.message
      });
    }
  }

  return results;
}

// 获取脚本执行历史（如果有历史记录表的话）
export async function getScriptExecutionHistory(deviceId, limit = 10) {
  try {
    // 这里假设有一个script_execution_history表
    // 现在先返回空数组，后续可以扩展
    return [];
  } catch (error) {
    console.error('获取脚本执行历史失败:', error);
    return [];
  }
}

// 定期清理临时文件
export async function cleanupTempFiles() {
  try {
    const tempDir = path.join(__dirname, '..', 'temp');
    
    // 检查临时目录是否存在
    try {
      await fs.access(tempDir);
    } catch {
      return; // 目录不存在，无需清理
    }

    const files = await fs.readdir(tempDir);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    for (const file of files) {
      const filePath = path.join(tempDir, file);
      const stats = await fs.stat(filePath);
      
      if (now - stats.mtime.getTime() > maxAge) {
        await fs.unlink(filePath);
        console.log(`已清理过期临时文件: ${file}`);
      }
    }

  } catch (error) {
    console.error('清理临时文件失败:', error);
  }
}

// 每小时清理一次临时文件
setInterval(cleanupTempFiles, 60 * 60 * 1000);

// 应用启动时清理一次
cleanupTempFiles();
