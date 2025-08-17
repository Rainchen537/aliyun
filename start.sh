#!/bin/bash

# 阿里云转发入口机器监控和管理面板 - 快速启动脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# 检查Docker是否安装
check_docker() {
    log_step "检查Docker环境..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    log_info "Docker环境检查通过"
}

# 检查端口占用
check_ports() {
    log_step "检查端口占用..."
    
    ports=(80 3000 3306)
    for port in "${ports[@]}"; do
        if netstat -tuln 2>/dev/null | grep -q ":$port "; then
            log_warn "端口 $port 已被占用，可能会导致启动失败"
        fi
    done
}

# 创建环境配置文件
create_env_file() {
    log_step "创建环境配置文件..."
    
    if [ ! -f .env ]; then
        if [ -f env.example ]; then
            cp env.example .env
            log_info "已从 env.example 创建 .env 文件"
        else
            log_error "env.example 文件不存在"
            exit 1
        fi
    else
        log_info ".env 文件已存在，跳过创建"
    fi
}

# 构建和启动服务
start_services() {
    log_step "构建和启动服务..."
    
    # 停止可能正在运行的服务
    docker-compose down 2>/dev/null || true
    
    # 构建并启动服务
    docker-compose up -d --build
    
    if [ $? -eq 0 ]; then
        log_info "服务启动成功"
    else
        log_error "服务启动失败"
        exit 1
    fi
}

# 等待服务就绪
wait_for_services() {
    log_step "等待服务就绪..."
    
    # 等待数据库就绪
    log_info "等待数据库启动..."
    timeout=60
    counter=0
    
    while [ $counter -lt $timeout ]; do
        if docker-compose exec -T mysql mysqladmin ping -h"localhost" --silent; then
            log_info "数据库已就绪"
            break
        fi
        
        counter=$((counter + 1))
        sleep 1
        
        if [ $counter -eq $timeout ]; then
            log_error "数据库启动超时"
            exit 1
        fi
    done
    
    # 等待后端服务就绪
    log_info "等待后端服务启动..."
    timeout=60
    counter=0
    
    while [ $counter -lt $timeout ]; do
        if curl -f http://localhost:3000/api/health &>/dev/null; then
            log_info "后端服务已就绪"
            break
        fi
        
        counter=$((counter + 1))
        sleep 1
        
        if [ $counter -eq $timeout ]; then
            log_error "后端服务启动超时"
            exit 1
        fi
    done
    
    # 等待前端服务就绪
    log_info "等待前端服务启动..."
    timeout=30
    counter=0
    
    while [ $counter -lt $timeout ]; do
        if curl -f http://localhost &>/dev/null; then
            log_info "前端服务已就绪"
            break
        fi
        
        counter=$((counter + 1))
        sleep 1
        
        if [ $counter -eq $timeout ]; then
            log_error "前端服务启动超时"
            exit 1
        fi
    done
}

# 显示服务状态
show_status() {
    log_step "服务状态："
    docker-compose ps
    
    echo ""
    log_info "服务地址："
    echo "  前端界面: http://localhost"
    echo "  后端API:  http://localhost:3000/api"
    echo "  健康检查: http://localhost:3000/api/health"
    echo ""
    
    log_info "常用命令："
    echo "  查看日志: docker-compose logs -f"
    echo "  停止服务: docker-compose down"
    echo "  重启服务: docker-compose restart"
    echo "  查看状态: docker-compose ps"
}

# 主函数
main() {
    echo "======================================"
    echo "阿里云转发入口机器监控和管理面板"
    echo "快速启动脚本"
    echo "======================================"
    echo ""
    
    check_docker
    check_ports
    create_env_file
    start_services
    wait_for_services
    show_status
    
    echo ""
    log_info "🎉 系统启动完成！"
    log_info "请访问 http://localhost 开始使用"
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
