<template>
  <el-card>
    <template #header>
      <span>{{ isEdit ? '编辑帖子' : '新建帖子' }}</span>
    </template>

    <el-form :model="form" :rules="rules" ref="formRef" label-width="80px" style="max-width: 800px">
      <el-form-item label="标题" prop="title">
        <el-input v-model="form.title" placeholder="请输入标题" />
      </el-form-item>
      <el-form-item label="内容">
        <el-input v-model="form.content" type="textarea" :rows="10" placeholder="请输入内容" />
      </el-form-item>
      <el-form-item label="关联PDF">
        <el-select v-model="form.pdfId" placeholder="选择关联的PDF" clearable filterable>
          <el-option v-for="pdf in pdfs" :key="pdf.id" :label="pdf.original_name" :value="pdf.id" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="savePost" :loading="saving">保存</el-button>
        <el-button @click="$router.push('/posts')">取消</el-button>
      </el-form-item>
    </el-form>
  </el-card>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import api from '../utils/api'

const route = useRoute()
const router = useRouter()
const formRef = ref()
const saving = ref(false)
const pdfs = ref([])

const isEdit = computed(() => !!route.params.id)

const form = reactive({
  title: '',
  content: '',
  pdfId: null
})

const rules = {
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }]
}

const loadPDFs = async () => {
  const res = await api.get('/pdf/list', { params: { pageSize: 1000 } })
  pdfs.value = res.data.pdfs
}

const loadPost = async () => {
  if (isEdit.value) {
    const res = await api.get(`/post/${route.params.id}`)
    form.title = res.data.post.title
    form.content = res.data.post.content
    form.pdfId = res.data.post.pdf_id
  }
}

const savePost = async () => {
  await formRef.value.validate()
  saving.value = true
  try {
    if (isEdit.value) {
      await api.put(`/post/${route.params.id}`, form)
      ElMessage.success('更新成功')
    } else {
      await api.post('/post/create', form)
      ElMessage.success('创建成功')
    }
    router.push('/posts')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadPDFs()
  loadPost()
})
</script>
